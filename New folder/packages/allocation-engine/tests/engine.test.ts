import assert from 'node:assert/strict';
import { allocate } from '../src/engine';
import { validate } from '../src/validator';
import { generateRoster } from '../src/roster';
import { EngineInput } from '../src/types';

const sampleInput: EngineInput = {
  sessionId: 'sess-2026-01',
  config: { separateSameGroupAdjacent: true, separateSameSubjectAdjacent: false },
  candidates: [
    { registrationId: 'r1', candidateId: 'c1', subjectCode: 'CS101', groupCode: 'G1', requiresAccessibleSeat: false },
    { registrationId: 'r2', candidateId: 'c2', subjectCode: 'CS101', groupCode: 'G1', requiresAccessibleSeat: false },
    { registrationId: 'r3', candidateId: 'c3', subjectCode: 'CS102', groupCode: 'G2', requiresAccessibleSeat: true },
  ],
  rooms: [
    {
      roomId: 'room-a',
      roomCode: 'A101',
      isAccessible: true,
      seats: [
        { seatId: 's1', roomId: 'room-a', seatCode: 'A1', row: 0, col: 0, status: 'ACCESSIBLE' },
        { seatId: 's2', roomId: 'room-a', seatCode: 'A2', row: 0, col: 1, status: 'AVAILABLE' },
        { seatId: 's3', roomId: 'room-a', seatCode: 'A3', row: 1, col: 0, status: 'BLOCKED' },
        { seatId: 's4', roomId: 'room-a', seatCode: 'A4', row: 1, col: 1, status: 'AVAILABLE' },
      ],
    },
  ],
};

// 1. Determinism test
const run1 = allocate(sampleInput);
const run2 = allocate(sampleInput);
assert.equal(run1.isFeasible, true);
assert.deepEqual(run1, run2, 'Engine must be strictly deterministic');

// 2. Independent validator passes valid output
const report = validate(sampleInput, run1);
assert.equal(report.valid, true, JSON.stringify(report.errors));

// 3. Validator catches deliberately corrupted seat collision
const corrupted = structuredClone(run1);
corrupted.assignments[1].seatId = corrupted.assignments[0].seatId;
assert.equal(validate(sampleInput, corrupted).valid, false);

// 4. Roster conflict test
const roster = generateRoster(
  [{ invigilatorId: 'inv-1', availableSessionIds: ['sess-1'], maxDuties: 2 }],
  [
    { slotId: 'slot-1', sessionId: 'sess-1', roomId: 'room-a', startIso: '2026-12-22T09:00:00Z', endIso: '2026-12-22T12:00:00Z' },
    { slotId: 'slot-2', sessionId: 'sess-1', roomId: 'room-b', startIso: '2026-12-22T10:00:00Z', endIso: '2026-12-22T13:00:00Z' },
  ]
);
assert.equal(roster.isFeasible, false);
assert.equal(roster.assignments.length, 1);
assert.equal(roster.unassigned.length, 1);

console.log('ALL SEATFORGE ENGINE & INVARIANT TESTS PASSED');
