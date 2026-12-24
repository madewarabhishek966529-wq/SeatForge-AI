import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import {
  allocate,
  canonicalJson,
  generateRoster,
  sha256Hex,
  validateAllocation,
  validateRoster,
  type AllocationSnapshot,
  type RosterSnapshot,
} from '../src/index';

// Seeded PRNG (mulberry32) used ONLY in test harness for deterministic property tests
function makePrng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function baseSnapshot(): AllocationSnapshot {
  return {
    schemaVersion: 1,
    session: {
      id: 'sess-2026-01',
      startsAt: '2026-12-28T09:00:00Z',
      endsAt: '2026-12-28T12:00:00Z',
    },
    policy: {
      separationRadius: 1,
      seatsPerInvigilator: 30,
      maxDutiesPerDay: 2,
      minDutyGapMinutes: 30,
      occupancyBalanceTolerancePct: 15,
    },
    subjects: [{ code: 'CS101', durationMinutes: 180 }, { code: 'CS102', durationMinutes: 180 }],
    candidates: [
      { candidateId: 'C-001', subjectCode: 'CS101', group: 'G1', accessibilityNeeds: false },
      { candidateId: 'C-002', subjectCode: 'CS101', group: 'G2', accessibilityNeeds: false },
      { candidateId: 'C-003', subjectCode: 'CS102', group: 'G2', accessibilityNeeds: true },
    ],
    rooms: [
      {
        id: 'room-a',
        name: 'A101',
        rows: 2,
        columns: 2,
        seats: [
          { row: 0, column: 0, state: 'ACCESSIBLE' },
          { row: 1, column: 0, state: 'BLOCKED' },
        ],
      },
    ],
    config: {
      subjectRooms: [
        { subjectCode: 'CS101', roomIds: ['room-a'] },
        { subjectCode: 'CS102', roomIds: ['room-a'] },
      ],
      rules: [
        { id: 'r-group', type: 'SAME_GROUP', severity: 'HARD', radius: 1, candidateIdA: null, candidateIdB: null },
        { id: 'r-subj', type: 'SAME_SUBJECT', severity: 'SOFT', radius: 1, candidateIdA: null, candidateIdB: null },
      ],
      weights: {
        spreadGroup: 60,
        spreadSubject: 40,
        balanceOccupancy: 50,
        minimiseUnusedCapacity: 20,
        accessiblePreference: 80,
        invigilatorBalance: 50,
      },
    },
  };
}

// 1. Exact Role 02 SHA-256 worked vector (DETERMINISM_AND_VERSIONING.md §12)
{
  const example = {
    schemaVersion: 1,
    session: {
      id: '11111111-1111-4111-8111-111111111111',
      startsAt: '2026-03-14T09:00:00Z',
      endsAt: '2026-03-14T12:00:00Z',
    },
    subjects: [{ code: 'MATH101', durationMinutes: 180 }],
    candidates: [
      { candidateId: 'CAN-0001', subjectCode: 'MATH101', group: 'B1', accessibilityNeeds: true },
      { candidateId: 'CAN-0002', subjectCode: 'MATH101', group: null, accessibilityNeeds: false },
    ],
    rooms: [{ id: '22222222-2222-4222-8222-222222222222', rows: 1, columns: 2, seats: [] }],
    config: {
      subjectRooms: [{ subject: 'MATH101', rooms: ['22222222-2222-4222-8222-222222222222'] }],
      rules: [],
      weights: { spreadGroup: 50 },
    },
  };
  const canon = canonicalJson(example);
  const hash = sha256Hex(canon);
  assert.equal(
    hash,
    'e8893c30df30e266c7013084df5f58f523760a218c5ada8d8cbfd2137d734ffc',
    'Canonical JSON SHA-256 must match Role 02 worked vector'
  );
}

// 2. Determinism across 50 runs and shuffled input order
{
  const snap = baseSnapshot();
  const first = allocate(snap);
  assert.equal(first.status, 'SUCCEEDED');
  assert.equal(validateAllocation(snap, first).result, 'PASS');

  for (let i = 0; i < 50; i++) {
    const out = allocate(snap);
    assert.equal(out.outputHash, first.outputHash);
    assert.deepEqual(out, first);
  }

  const shuffled = structuredClone(snap);
  shuffled.candidates.reverse();
  shuffled.config.rules.reverse();
  shuffled.config.subjectRooms.reverse();
  const shuffledOut = allocate(shuffled);
  assert.equal(shuffledOut.snapshotHash, first.snapshotHash);
  assert.equal(shuffledOut.outputHash, first.outputHash);
}

// 3. Purity sandbox test: Date.now and Math.random throw
{
  const origNow = Date.now;
  const origRand = Math.random;
  Date.now = () => {
    throw new Error('Clock access forbidden inside allocation engine');
  };
  Math.random = () => {
    throw new Error('Randomness forbidden inside allocation engine');
  };
  try {
    const snap = baseSnapshot();
    const out = allocate(snap);
    assert.equal(out.status, 'SUCCEEDED');
    assert.equal(validateAllocation(snap, out).result, 'PASS');

    const rosterSnap: RosterSnapshot = {
      schemaVersion: 1,
      session: snap.session,
      allocationOutputHash: out.outputHash,
      policy: { seatsPerInvigilator: 30, maxDutiesPerDay: 2, minDutyGapMinutes: 30 },
      rooms: [{ roomId: 'room-a', roomName: 'A101', occupiedCount: 3 }],
      invigilators: [
        {
          userId: 'inv-1',
          userName: 'Alice',
          availability: [{ startsAt: '2026-12-28T08:00:00Z', endsAt: '2026-12-28T14:00:00Z' }],
          existingDuties: [],
        },
      ],
    };
    const rOut = generateRoster(rosterSnap);
    assert.equal(rOut.status, 'SUCCEEDED');
    assert.equal(validateRoster(rosterSnap, rOut).result, 'PASS');
  } finally {
    Date.now = origNow;
    Math.random = origRand;
  }
}

// 4. Infeasibility cases (never fabricate partial assignments)
{
  const noRoom = baseSnapshot();
  noRoom.config.subjectRooms = [{ subjectCode: 'CS101', roomIds: ['room-a'] }];
  const r1 = allocate(noRoom);
  assert.equal(r1.status, 'INFEASIBLE');
  assert.equal(r1.assignments.length, 0);
  assert.ok(r1.infeasibility?.causes.includes('NO_ELIGIBLE_ROOM'));

  const noCap = baseSnapshot();
  noCap.candidates.push({ candidateId: 'C-004', subjectCode: 'CS101', group: 'G3', accessibilityNeeds: false });
  const r2 = allocate(noCap);
  assert.equal(r2.status, 'INFEASIBLE');
  assert.equal(r2.assignments.length, 0);
  assert.ok(r2.infeasibility?.causes.includes('INSUFFICIENT_SEATS'));

  const hardSep = baseSnapshot();
  hardSep.candidates = [
    { candidateId: 'C-1', subjectCode: 'CS101', group: 'SAME', accessibilityNeeds: false },
    { candidateId: 'C-2', subjectCode: 'CS101', group: 'SAME', accessibilityNeeds: false },
    { candidateId: 'C-3', subjectCode: 'CS101', group: 'SAME', accessibilityNeeds: false },
  ];
  const r3 = allocate(hardSep);
  assert.equal(r3.status, 'INFEASIBLE');
  assert.equal(r3.assignments.length, 0);
  assert.ok(r3.infeasibility?.causes.includes('SEPARATION_UNSATISFIABLE'));
}

// 5. Independent validator catches one injected violation per HardRule (all 6)
{
  const snap = baseSnapshot();
  const validOut = allocate(snap);
  assert.equal(validateAllocation(snap, validOut).result, 'PASS');

  // 5a. SINGLE_ASSIGNMENT (duplicate candidate)
  const dupCand = structuredClone(validOut);
  dupCand.assignments.push({ ...dupCand.assignments[0]! });
  assert.ok(validateAllocation(snap, dupCand).violations.some((v) => v.rule === 'SINGLE_ASSIGNMENT'));

  // 5b. SINGLE_OCCUPANT (seat collision)
  const seatColl = structuredClone(validOut);
  seatColl.assignments[1]!.row = seatColl.assignments[0]!.row;
  seatColl.assignments[1]!.column = seatColl.assignments[0]!.column;
  assert.ok(validateAllocation(snap, seatColl).violations.some((v) => v.rule === 'SINGLE_OCCUPANT'));

  // 5c. CAPACITY_BLOCKED_SEATS (placed on blocked seat (1,0))
  const blocked = structuredClone(validOut);
  blocked.assignments[0]!.row = 1;
  blocked.assignments[0]!.column = 0;
  assert.ok(validateAllocation(snap, blocked).violations.some((v) => v.rule === 'CAPACITY_BLOCKED_SEATS'));

  // 5d. USABLE_SEAT_ELIGIBLE_ROOM (unknown/ineligible room)
  const badRoom = structuredClone(validOut);
  badRoom.assignments[0]!.roomId = 'room-unknown';
  assert.ok(validateAllocation(snap, badRoom).violations.some((v) => v.rule === 'USABLE_SEAT_ELIGIBLE_ROOM'));

  // 5e. SUBJECT_SESSION_RELEVANCE (wrong subject code)
  const badSub = structuredClone(validOut);
  badSub.assignments[0]!.subjectCode = 'WRONG999';
  assert.ok(validateAllocation(snap, badSub).violations.some((v) => v.rule === 'SUBJECT_SESSION_RELEVANCE'));

  // 5f. HARD_SEPARATION (two G2 candidates adjacent)
  const sepSnap = baseSnapshot();
  sepSnap.rooms[0]!.seats = [];
  const badSep = allocate(sepSnap);
  assert.equal(badSep.status, 'SUCCEEDED');
  const c2 = badSep.assignments.find((a) => a.candidateId === 'C-002')!;
  const c3 = badSep.assignments.find((a) => a.candidateId === 'C-003')!;
  c2.row = 0;
  c2.column = 0;
  c3.row = 0;
  c3.column = 1;
  const c1 = badSep.assignments.find((a) => a.candidateId === 'C-001')!;
  c1.row = 1;
  c1.column = 1;
  assert.ok(validateAllocation(sepSnap, badSep).violations.some((v) => v.rule === 'HARD_SEPARATION'));
}

// 6. Property-based randomized test (200 seeded scenarios)
{
  const rand = makePrng(20261224);
  let succeededCount = 0;
  for (let t = 0; t < 200; t++) {
    const rows = 3 + Math.floor(rand() * 4);
    const cols = 3 + Math.floor(rand() * 4);
    const rooms = [0, 1].map((idx) => {
      const seats: AllocationSnapshot['rooms'][0]['seats'] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p = rand();
          if (p < 0.1) seats.push({ row: r, column: c, state: 'BLOCKED' });
          else if (p < 0.15) seats.push({ row: r, column: c, state: 'ACCESSIBLE' });
        }
      }
      return { id: `R${idx}`, name: `Room ${idx}`, rows, columns: cols, seats };
    });
    const numCands = 5 + Math.floor(rand() * 14);
    const candidates = Array.from({ length: numCands }, (_, i) => ({
      candidateId: `C-${String(i).padStart(3, '0')}`,
      subjectCode: rand() < 0.5 ? 'S1' : 'S2',
      group: `G${Math.floor(rand() * 4)}`,
      accessibilityNeeds: rand() < 0.15,
    }));
    const snap: AllocationSnapshot = {
      schemaVersion: 1,
      session: { id: `p-${t}`, startsAt: '2026-12-28T09:00:00Z', endsAt: '2026-12-28T12:00:00Z' },
      policy: { separationRadius: 1, seatsPerInvigilator: 30, maxDutiesPerDay: 2, minDutyGapMinutes: 30, occupancyBalanceTolerancePct: 15 },
      subjects: [{ code: 'S1', durationMinutes: 120 }, { code: 'S2', durationMinutes: 120 }],
      candidates,
      rooms,
      config: {
        subjectRooms: [{ subjectCode: 'S1', roomIds: ['R0', 'R1'] }, { subjectCode: 'S2', roomIds: ['R0', 'R1'] }],
        rules: [{ id: 'g', type: 'SAME_GROUP', severity: rand() < 0.7 ? 'HARD' : 'SOFT', radius: 1, candidateIdA: null, candidateIdB: null }],
        weights: { spreadGroup: 50, spreadSubject: 30, balanceOccupancy: 40, minimiseUnusedCapacity: 20, accessiblePreference: 70, invigilatorBalance: 50 },
      },
    };
    const out = allocate(snap);
    const check = validateAllocation(snap, out);
    assert.equal(check.result, 'PASS', `Scenario ${t} failed validation: ${JSON.stringify(check.violations)}`);
    if (out.status === 'SUCCEEDED') succeededCount++;
  }
  assert.ok(succeededCount > 100, `Expected >100 feasible random scenarios, got ${succeededCount}`);
}

// 7. Roster overlap, min-gap, maxDutiesPerDay & fairness tests
{
  const rosterSnap: RosterSnapshot = {
    schemaVersion: 1,
    session: { id: 'sess-r', startsAt: '2026-12-28T09:00:00Z', endsAt: '2026-12-28T12:00:00Z' },
    allocationOutputHash: '0'.repeat(64),
    policy: { seatsPerInvigilator: 30, maxDutiesPerDay: 1, minDutyGapMinutes: 30 },
    rooms: [
      { roomId: 'r1', roomName: 'H1', occupiedCount: 25 },
      { roomId: 'r2', roomName: 'H2', occupiedCount: 35 },
    ],
    invigilators: [
      { userId: 'u1', userName: 'Inv 1', availability: [{ startsAt: '2026-12-28T08:00:00Z', endsAt: '2026-12-28T13:00:00Z' }], existingDuties: [] },
      { userId: 'u2', userName: 'Inv 2', availability: [{ startsAt: '2026-12-28T08:00:00Z', endsAt: '2026-12-28T13:00:00Z' }], existingDuties: [{ startsAt: '2026-12-28T12:15:00Z', endsAt: '2026-12-28T14:00:00Z' }] }, // violates 30m gap
      { userId: 'u3', userName: 'Inv 3', availability: [{ startsAt: '2026-12-28T08:00:00Z', endsAt: '2026-12-28T13:00:00Z' }], existingDuties: [] },
    ],
  };
  const rOut = generateRoster(rosterSnap);
  assert.equal(rOut.status, 'INFEASIBLE');
  assert.equal(rOut.shortfalls.length, 1);
  assert.equal(rOut.shortfalls[0]!.shortfall, 1);
  assert.equal(validateRoster(rosterSnap, rOut).result, 'FAIL');
  // Add one more available invigilator -> SUCCEEDED & PASS
  rosterSnap.invigilators.push({
    userId: 'u4',
    userName: 'Inv 4',
    availability: [{ startsAt: '2026-12-28T08:00:00Z', endsAt: '2026-12-28T13:00:00Z' }],
    existingDuties: [],
  });
  const rOk = generateRoster(rosterSnap);
  assert.equal(rOk.status, 'SUCCEEDED');
  assert.equal(rOk.duties.length, 3);
  assert.equal(rOk.stats.spread <= 1, true);
  assert.equal(validateRoster(rosterSnap, rOk).result, 'PASS');
}

// 8. Performance benchmark: 2,000 candidates across 40 rooms (2,400 seats)
{
  const rooms = Array.from({ length: 40 }, (_, i) => ({
    id: `R-${String(i).padStart(2, '0')}`,
    name: `Hall ${i + 1}`,
    rows: 6,
    columns: 10,
    seats: [{ row: 0, column: 0, state: 'ACCESSIBLE' as const }],
  }));
  const candidates = Array.from({ length: 2000 }, (_, i) => ({
    candidateId: `CAND-${String(i).padStart(4, '0')}`,
    subjectCode: `SUB-${i % 5}`,
    group: `G-${i % 8}`,
    accessibilityNeeds: i % 50 === 0,
  }));
  const roomIds = rooms.map((r) => r.id);
  const benchSnap: AllocationSnapshot = {
    schemaVersion: 1,
    session: { id: 'bench', startsAt: '2026-12-28T09:00:00Z', endsAt: '2026-12-28T12:00:00Z' },
    policy: { separationRadius: 1, seatsPerInvigilator: 30, maxDutiesPerDay: 2, minDutyGapMinutes: 30, occupancyBalanceTolerancePct: 15 },
    subjects: Array.from({ length: 5 }, (_, i) => ({ code: `SUB-${i}`, durationMinutes: 180 })),
    candidates,
    rooms,
    config: {
      subjectRooms: Array.from({ length: 5 }, (_, i) => ({ subjectCode: `SUB-${i}`, roomIds })),
      rules: [{ id: 'r1', type: 'SAME_GROUP', severity: 'HARD', radius: 1, candidateIdA: null, candidateIdB: null }],
      weights: { spreadGroup: 50, spreadSubject: 30, balanceOccupancy: 40, minimiseUnusedCapacity: 20, accessiblePreference: 80, invigilatorBalance: 50 },
    },
  };
  const t0 = performance.now();
  const out = allocate(benchSnap);
  const t1 = performance.now();
  const val = validateAllocation(benchSnap, out);
  const t2 = performance.now();
  assert.equal(out.status, 'SUCCEEDED');
  assert.equal(val.result, 'PASS');
  console.log(`BENCHMARK 2000 candidates / 40 rooms: allocate=${(t1 - t0).toFixed(1)}ms validate=${(t2 - t1).toFixed(1)}ms score=${out.scores?.total}`);
  assert.ok(t2 - t0 < 5000, `Expected benchmark < 5000ms, got ${(t2 - t0).toFixed(1)}ms`);
}

console.log('ALL SEATFORGE ENGINE, DETERMINISM, VALIDATOR & BENCHMARK TESTS PASSED');
