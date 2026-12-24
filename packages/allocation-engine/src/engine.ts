import { canonicalizeAllocationSnapshot, canonicalJson, cmpCodePoint, sha256Hex } from './canonical';
import type {
  AllocationEngineOutput,
  AllocationSnapshot,
  EngineAssignment,
  EngineScores,
  EngineShortfall,
  EngineWarning,
  InfeasibilityCauseCode,
  SnapshotCandidate,
  SnapshotRoom,
} from './types';

export const ENGINE_VERSION = '2.0.0';
export const VALIDATOR_VERSION = '2.0.0';

const STATE_USABLE = 0;
const STATE_ACCESSIBLE = 1;
const STATE_BLOCKED = 2;
const STATE_RESERVED = 3;

interface InternalRoom {
  id: string;
  name: string;
  rows: number;
  cols: number;
  seatStates: Uint8Array;
  occupants: Array<SnapshotCandidate | null>;
  usableCount: number;
  accessibleTotal: number;
  occupiedCount: number;
  groupCounts: Map<string, number>;
  subjectCounts: Map<string, number>;
}

interface CompiledRules {
  hardGroupRadius: number;
  softGroupRadius: number;
  hardSubjectRadius: number;
  softSubjectRadius: number;
  hardPairs: Map<string, Array<{ otherId: string; radius: number; ruleId: string }>>;
  softPairs: Map<string, Array<{ otherId: string; radius: number; ruleId: string }>>;
  hardRuleIds: string[];
}

function buildInternalRoom(r: SnapshotRoom): InternalRoom {
  const total = r.rows * r.columns;
  const seatStates = new Uint8Array(total);
  for (const s of r.seats) {
    if (s.row >= 0 && s.row < r.rows && s.column >= 0 && s.column < r.columns) {
      const idx = s.row * r.columns + s.column;
      if (s.state === 'ACCESSIBLE') seatStates[idx] = STATE_ACCESSIBLE;
      else if (s.state === 'BLOCKED') seatStates[idx] = STATE_BLOCKED;
      else if (s.state === 'RESERVED') seatStates[idx] = STATE_RESERVED;
    }
  }
  let usableCount = 0;
  let accessibleTotal = 0;
  for (let i = 0; i < total; i++) {
    const st = seatStates[i];
    if (st === STATE_USABLE || st === STATE_ACCESSIBLE) usableCount++;
    if (st === STATE_ACCESSIBLE) accessibleTotal++;
  }
  return {
    id: r.id,
    name: r.name,
    rows: r.rows,
    cols: r.columns,
    seatStates,
    occupants: new Array<SnapshotCandidate | null>(total).fill(null),
    usableCount,
    accessibleTotal,
    occupiedCount: 0,
    groupCounts: new Map(),
    subjectCounts: new Map(),
  };
}

function compileRules(snapshot: AllocationSnapshot): CompiledRules {
  let hardGroupRadius = 0;
  let softGroupRadius = 0;
  let hardSubjectRadius = 0;
  let softSubjectRadius = 0;
  const hardPairs = new Map<string, Array<{ otherId: string; radius: number; ruleId: string }>>();
  const softPairs = new Map<string, Array<{ otherId: string; radius: number; ruleId: string }>>();
  const hardRuleIds: string[] = [];

  for (const rule of snapshot.config.rules) {
    const radius = Math.max(1, rule.radius);
    if (rule.severity === 'HARD') hardRuleIds.push(rule.id);

    if (rule.type === 'SAME_GROUP') {
      if (rule.severity === 'HARD') hardGroupRadius = Math.max(hardGroupRadius, radius);
      else softGroupRadius = Math.max(softGroupRadius, radius);
    } else if (rule.type === 'SAME_SUBJECT') {
      if (rule.severity === 'HARD') hardSubjectRadius = Math.max(hardSubjectRadius, radius);
      else softSubjectRadius = Math.max(softSubjectRadius, radius);
    } else if (rule.type === 'CANDIDATE_PAIR' && rule.candidateIdA && rule.candidateIdB) {
      const target = rule.severity === 'HARD' ? hardPairs : softPairs;
      const listA = target.get(rule.candidateIdA) ?? [];
      listA.push({ otherId: rule.candidateIdB, radius, ruleId: rule.id });
      target.set(rule.candidateIdA, listA);

      const listB = target.get(rule.candidateIdB) ?? [];
      listB.push({ otherId: rule.candidateIdA, radius, ruleId: rule.id });
      target.set(rule.candidateIdB, listB);
    }
  }

  return { hardGroupRadius, softGroupRadius, hardSubjectRadius, softSubjectRadius, hardPairs, softPairs, hardRuleIds };
}

function violatesHardAt(
  room: InternalRoom,
  row: number,
  col: number,
  cand: SnapshotCandidate,
  rules: CompiledRules,
  ignoreCandId?: string
): boolean {
  const pairList = rules.hardPairs.get(cand.candidateId);
  const maxR = Math.max(
    rules.hardGroupRadius,
    rules.hardSubjectRadius,
    pairList ? pairList.reduce((m, p) => (p.radius > m ? p.radius : m), 0) : 0
  );
  if (maxR === 0) return false;

  const rMin = Math.max(0, row - maxR);
  const rMax = Math.min(room.rows - 1, row + maxR);
  const cMin = Math.max(0, col - maxR);
  const cMax = Math.min(room.cols - 1, col + maxR);

  for (let nr = rMin; nr <= rMax; nr++) {
    const dr = Math.abs(nr - row);
    const rowOff = nr * room.cols;
    for (let nc = cMin; nc <= cMax; nc++) {
      const dist = dr + Math.abs(nc - col);
      if (dist === 0 || dist > maxR) continue;
      const other = room.occupants[rowOff + nc];
      if (!other || other.candidateId === ignoreCandId) continue;

      if (cand.group !== null && other.group !== null && cand.group === other.group && dist <= rules.hardGroupRadius) {
        return true;
      }
      if (cand.subjectCode === other.subjectCode && dist <= rules.hardSubjectRadius) {
        return true;
      }
      if (pairList) {
        for (const p of pairList) {
          if (p.otherId === other.candidateId && dist <= p.radius) return true;
        }
      }
    }
  }
  return false;
}

function softPenaltyAt(
  room: InternalRoom,
  row: number,
  col: number,
  cand: SnapshotCandidate,
  rules: CompiledRules,
  weights: AllocationSnapshot['config']['weights'],
  seatIsAccessible: boolean,
  avgOccPermille: number
): number {
  let penalty = 0;

  if (cand.accessibilityNeeds && !seatIsAccessible) {
    penalty += weights.accessiblePreference * 20;
  } else if (!cand.accessibilityNeeds && seatIsAccessible) {
    // Keep accessible seats free for candidates who need them.
    penalty += Math.max(5, weights.accessiblePreference * 4);
  }

  const pairList = rules.softPairs.get(cand.candidateId);
  const maxR = Math.max(
    rules.softGroupRadius,
    rules.softSubjectRadius,
    pairList ? pairList.reduce((m, p) => (p.radius > m ? p.radius : m), 0) : 0
  );
  if (maxR > 0) {
    const rMin = Math.max(0, row - maxR);
    const rMax = Math.min(room.rows - 1, row + maxR);
    const cMin = Math.max(0, col - maxR);
    const cMax = Math.min(room.cols - 1, col + maxR);
    for (let nr = rMin; nr <= rMax; nr++) {
      const dr = Math.abs(nr - row);
      const rowOff = nr * room.cols;
      for (let nc = cMin; nc <= cMax; nc++) {
        const dist = dr + Math.abs(nc - col);
        if (dist === 0 || dist > maxR) continue;
        const other = room.occupants[rowOff + nc];
        if (!other) continue;
        if (cand.group !== null && other.group !== null && cand.group === other.group && dist <= rules.softGroupRadius) {
          penalty += weights.spreadGroup * 3;
        }
        if (cand.subjectCode === other.subjectCode && dist <= rules.softSubjectRadius) {
          penalty += weights.spreadSubject * 3;
        }
        if (pairList) {
          for (const p of pairList) {
            if (p.otherId === other.candidateId && dist <= p.radius) penalty += weights.spreadGroup * 4;
          }
        }
      }
    }
  }

  if (cand.group !== null) {
    const gc = room.groupCounts.get(cand.group) ?? 0;
    penalty += Math.trunc((gc * weights.spreadGroup) / 10);
  }
  const sc = room.subjectCounts.get(cand.subjectCode) ?? 0;
  penalty += Math.trunc((sc * weights.spreadSubject) / 10);

  if (room.usableCount > 0) {
    const occPermille = Math.trunc(((room.occupiedCount + 1) * 1000) / room.usableCount);
    const overAvg = occPermille > avgOccPermille ? occPermille - avgOccPermille : 0;
    penalty += Math.trunc((overAvg * weights.balanceOccupancy) / 50);
    if (room.occupiedCount === 0 && weights.minimiseUnusedCapacity > 0) {
      penalty += Math.trunc(weights.minimiseUnusedCapacity / 2);
    }
  }

  return penalty;
}

function placeCandidate(room: InternalRoom, idx: number, cand: SnapshotCandidate): void {
  room.occupants[idx] = cand;
  room.occupiedCount++;
  if (cand.group !== null) room.groupCounts.set(cand.group, (room.groupCounts.get(cand.group) ?? 0) + 1);
  room.subjectCounts.set(cand.subjectCode, (room.subjectCounts.get(cand.subjectCode) ?? 0) + 1);
}

function unplaceCandidate(room: InternalRoom, idx: number, cand: SnapshotCandidate): void {
  room.occupants[idx] = null;
  room.occupiedCount--;
  if (cand.group !== null) {
    const next = (room.groupCounts.get(cand.group) ?? 1) - 1;
    if (next <= 0) room.groupCounts.delete(cand.group);
    else room.groupCounts.set(cand.group, next);
  }
  const nextSub = (room.subjectCounts.get(cand.subjectCode) ?? 1) - 1;
  if (nextSub <= 0) room.subjectCounts.delete(cand.subjectCode);
  else room.subjectCounts.set(cand.subjectCode, nextSub);
}

function buildInfeasibleOutput(
  snapshotHash: string,
  causes: InfeasibilityCauseCode[],
  shortfalls: EngineShortfall[],
  blockingRuleIds: string[],
  explanation: string,
  suggestions: string[]
): AllocationEngineOutput {
  const uniqueCauses = Array.from(new Set(causes)).sort(cmpCodePoint) as InfeasibilityCauseCode[];
  const totalShortfall = shortfalls.reduce((sum, s) => sum + s.shortfall, 0);
  const infeasibility = {
    causes: uniqueCauses,
    totalShortfall,
    shortfalls,
    blockingRuleIds: Array.from(new Set(blockingRuleIds)).sort(cmpCodePoint),
    explanation,
    suggestions,
  };
  return {
    status: 'INFEASIBLE',
    engineVersion: ENGINE_VERSION,
    validatorVersion: VALIDATOR_VERSION,
    seedPolicy: 'none',
    snapshotHash,
    outputHash: sha256Hex(canonicalJson({ status: 'INFEASIBLE', infeasibility })),
    assignments: [],
    warnings: [],
    scores: null,
    infeasibility,
  };
}

export function allocate(rawSnapshot: AllocationSnapshot): AllocationEngineOutput {
  const snapshot = canonicalizeAllocationSnapshot(rawSnapshot);
  const snapshotHash = sha256Hex(canonicalJson(snapshot));

  const rooms = snapshot.rooms.map(buildInternalRoom);
  const roomById = new Map<string, InternalRoom>();
  for (const r of rooms) roomById.set(r.id, r);

  const subjectRoomsMap = new Map<string, InternalRoom[]>();
  for (const sr of snapshot.config.subjectRooms) {
    const eligible = sr.roomIds
      .map((id) => roomById.get(id))
      .filter((r): r is InternalRoom => r !== undefined && r.usableCount > 0);
    subjectRoomsMap.set(sr.subjectCode, eligible);
  }

  // Group counts for MRV ordering and pre-flight capacity checks
  const subjectCandCount = new Map<string, number>();
  const groupCandCount = new Map<string, number>();
  for (const c of snapshot.candidates) {
    subjectCandCount.set(c.subjectCode, (subjectCandCount.get(c.subjectCode) ?? 0) + 1);
    if (c.group !== null) {
      groupCandCount.set(c.group, (groupCandCount.get(c.group) ?? 0) + 1);
    }
  }

  // Pre-flight checks: eligible rooms and capacity
  const causes: InfeasibilityCauseCode[] = [];
  const shortfalls: EngineShortfall[] = [];
  for (const [subjectCode, count] of [...subjectCandCount.entries()].sort((a, b) => cmpCodePoint(a[0], b[0]))) {
    const eligibleRooms = subjectRoomsMap.get(subjectCode) ?? [];
    if (eligibleRooms.length === 0) {
      causes.push('NO_ELIGIBLE_ROOM');
      shortfalls.push({ subjectCode, roomId: null, required: count, available: 0, shortfall: count });
      continue;
    }
    const eligibleSeats = eligibleRooms.reduce((sum, r) => sum + r.usableCount, 0);
    if (count > eligibleSeats) {
      causes.push('INSUFFICIENT_SEATS');
      shortfalls.push({
        subjectCode,
        roomId: null,
        required: count,
        available: eligibleSeats,
        shortfall: count - eligibleSeats,
      });
    }
  }

  const totalUsable = rooms.reduce((sum, r) => sum + r.usableCount, 0);
  if (causes.length === 0 && snapshot.candidates.length > totalUsable) {
    causes.push('INSUFFICIENT_SEATS');
    shortfalls.push({
      subjectCode: null,
      roomId: null,
      required: snapshot.candidates.length,
      available: totalUsable,
      shortfall: snapshot.candidates.length - totalUsable,
    });
  }

  if (causes.length > 0) {
    const isNoRoom = causes.includes('NO_ELIGIBLE_ROOM');
    const totalShortfall = shortfalls.reduce((s, x) => s + x.shortfall, 0);
    return buildInfeasibleOutput(
      snapshotHash,
      causes,
      shortfalls,
      [],
      isNoRoom
        ? 'One or more subjects have no eligible rooms with usable seats.'
        : `Eligible usable seats are short by ${totalShortfall} seat(s).`,
      [
        isNoRoom ? 'Map at least one room with usable seats to every subject with candidates.' : 'Add another room or unblock reserved/blocked seats.',
        'Review room eligibility mappings in Allocation Configuration.',
      ]
    );
  }

  const rules = compileRules(snapshot);
  const weights = snapshot.config.weights;

  // Deterministic MRV ordering
  const ordered = [...snapshot.candidates].sort((a, b) => {
    if (a.accessibilityNeeds !== b.accessibilityNeeds) return a.accessibilityNeeds ? -1 : 1;
    const ra = (subjectRoomsMap.get(a.subjectCode) ?? []).length;
    const rb = (subjectRoomsMap.get(b.subjectCode) ?? []).length;
    if (ra !== rb) return ra - rb;
    const ga = a.group !== null ? (groupCandCount.get(a.group) ?? 0) : 0;
    const gb = b.group !== null ? (groupCandCount.get(b.group) ?? 0) : 0;
    if (ga !== gb) return gb - ga;
    const gCmp = cmpCodePoint(a.group ?? '', b.group ?? '');
    if (gCmp !== 0) return gCmp;
    const sCmp = cmpCodePoint(a.subjectCode, b.subjectCode);
    if (sCmp !== 0) return sCmp;
    return cmpCodePoint(a.candidateId, b.candidateId);
  });

  const placementByCand = new Map<string, { room: InternalRoom; idx: number }>();

  const findBestSeat = (
    cand: SnapshotCandidate,
    ignoreCandId?: string
  ): { room: InternalRoom; idx: number; row: number; col: number; penalty: number } | null => {
    const eligible = subjectRoomsMap.get(cand.subjectCode) ?? [];
    const avgOccPermille = totalUsable > 0 ? Math.trunc((snapshot.candidates.length * 1000) / totalUsable) : 0;
    let best: { room: InternalRoom; idx: number; row: number; col: number; penalty: number } | null = null;

    for (const room of eligible) {
      if (room.occupiedCount >= room.usableCount) continue;
      for (let idx = 0; idx < room.seatStates.length; idx++) {
        const st = room.seatStates[idx];
        if (st !== STATE_USABLE && st !== STATE_ACCESSIBLE) continue;
        if (room.occupants[idx] !== null) continue;
        const row = Math.trunc(idx / room.cols);
        const col = idx - row * room.cols;
        if (violatesHardAt(room, row, col, cand, rules, ignoreCandId)) continue;

        const penalty = softPenaltyAt(room, row, col, cand, rules, weights, st === STATE_ACCESSIBLE, avgOccPermille);
        if (
          best === null ||
          penalty < best.penalty ||
          (penalty === best.penalty &&
            (cmpCodePoint(room.id, best.room.id) < 0 ||
              (room.id === best.room.id && (row < best.row || (row === best.row && col < best.col)))))
        ) {
          best = { room, idx, row, col, penalty };
        }
      }
    }
    return best;
  };

  for (const cand of ordered) {
    const chosen = findBestSeat(cand);
    if (chosen) {
      placeCandidate(chosen.room, chosen.idx, cand);
      placementByCand.set(cand.candidateId, { room: chosen.room, idx: chosen.idx });
      continue;
    }

    // Bounded deterministic 1-swap repair: relocate a single conflicting occupant.
    const eligible = subjectRoomsMap.get(cand.subjectCode) ?? [];
    let repaired = false;
    for (const room of eligible) {
      if (repaired) break;
      for (let idx = 0; idx < room.seatStates.length; idx++) {
        const st = room.seatStates[idx];
        if (st !== STATE_USABLE && st !== STATE_ACCESSIBLE) continue;
        const row = Math.trunc(idx / room.cols);
        const col = idx - row * room.cols;

        if (room.occupants[idx] !== null) {
          const occupant = room.occupants[idx]!;
          unplaceCandidate(room, idx, occupant);
          if (!violatesHardAt(room, row, col, cand, rules)) {
            placeCandidate(room, idx, cand);
            const relocated = findBestSeat(occupant);
            if (relocated) {
              placeCandidate(relocated.room, relocated.idx, occupant);
              placementByCand.set(cand.candidateId, { room, idx });
              placementByCand.set(occupant.candidateId, { room: relocated.room, idx: relocated.idx });
              repaired = true;
              break;
            }
            unplaceCandidate(room, idx, cand);
          }
          placeCandidate(room, idx, occupant);
        }
      }
    }

    if (!repaired) {
      const remainingFree = eligible.reduce((s, r) => s + (r.usableCount - r.occupiedCount), 0);
      return buildInfeasibleOutput(
        snapshotHash,
        ['SEPARATION_UNSATISFIABLE'],
        [{ subjectCode: cand.subjectCode, roomId: null, required: 1, available: remainingFree, shortfall: 1 }],
        rules.hardRuleIds,
        `Cannot place candidate ${cand.candidateId} (${cand.subjectCode}${cand.group ? `, group ${cand.group}` : ''}) without violating hard separation constraints.`,
        [
          'Add another room or unblock seats to increase seating spacing.',
          'Reduce the hard separation radius or switch the rule severity from HARD to SOFT.',
        ]
      );
    }
  }

  // Build canonical assignments sorted by candidateId
  const assignments: EngineAssignment[] = snapshot.candidates
    .map((cand) => {
      const placed = placementByCand.get(cand.candidateId)!;
      const row = Math.trunc(placed.idx / placed.room.cols);
      const column = placed.idx - row * placed.room.cols;
      return {
        candidateId: cand.candidateId,
        subjectCode: cand.subjectCode,
        roomId: placed.room.id,
        roomName: placed.room.name,
        row,
        column,
        accessibleSeat: placed.room.seatStates[placed.idx] === STATE_ACCESSIBLE,
      };
    })
    .sort((a, b) => cmpCodePoint(a.candidateId, b.candidateId));

  // Evaluate soft warnings & integer scores (0..1000)
  const warnings: EngineWarning[] = [];
  let accessibleNeeded = 0;
  let accessibleMatched = 0;
  const missedAccessible: string[] = [];
  for (const cand of snapshot.candidates) {
    if (!cand.accessibilityNeeds) continue;
    accessibleNeeded++;
    const placed = placementByCand.get(cand.candidateId)!;
    if (placed.room.seatStates[placed.idx] === STATE_ACCESSIBLE) accessibleMatched++;
    else missedAccessible.push(cand.candidateId);
  }
  if (missedAccessible.length > 0) {
    warnings.push({
      type: 'ACCESSIBLE_SEAT_MISSED',
      severity: 'HIGH',
      message: `${missedAccessible.length} candidate(s) requesting accessible seating were placed in standard seats.`,
      candidateIds: missedAccessible.sort(cmpCodePoint),
      roomId: null,
    });
  }

  let softGroupChecks = 0;
  let softGroupMisses = 0;
  let softSubjectChecks = 0;
  let softSubjectMisses = 0;
  const softGroupAffected = new Set<string>();
  const softSubjectAffected = new Set<string>();
  const candById = new Map(snapshot.candidates.map((c) => [c.candidateId, c]));

  for (const room of rooms) {
    const maxSoftR = Math.max(rules.softGroupRadius, rules.softSubjectRadius);
    if (maxSoftR <= 0) continue;
    for (let r = 0; r < room.rows; r++) {
      for (let c = 0; c < room.cols; c++) {
        const a = room.occupants[r * room.cols + c];
        if (!a) continue;
        for (let nr = r; nr <= Math.min(room.rows - 1, r + maxSoftR); nr++) {
          const ncStart = nr === r ? c + 1 : Math.max(0, c - maxSoftR);
          const ncEnd = Math.min(room.cols - 1, c + maxSoftR);
          for (let nc = ncStart; nc <= ncEnd; nc++) {
            const dist = Math.abs(nr - r) + Math.abs(nc - c);
            if (dist === 0 || dist > maxSoftR) continue;
            const b = room.occupants[nr * room.cols + nc];
            if (!b) continue;
            if (a.group !== null && b.group !== null && dist <= rules.softGroupRadius) {
              softGroupChecks++;
              if (a.group === b.group) {
                softGroupMisses++;
                softGroupAffected.add(a.candidateId);
                softGroupAffected.add(b.candidateId);
              }
            }
            if (dist <= rules.softSubjectRadius) {
              softSubjectChecks++;
              if (a.subjectCode === b.subjectCode) {
                softSubjectMisses++;
                softSubjectAffected.add(a.candidateId);
                softSubjectAffected.add(b.candidateId);
              }
            }
          }
        }
      }
    }
  }

  if (softGroupMisses > 0) {
    warnings.push({
      type: 'SOFT_SEPARATION_MISS',
      severity: 'WARN',
      message: `${softGroupMisses} adjacent pair(s) share the same candidate group within soft radius ${rules.softGroupRadius}.`,
      candidateIds: Array.from(softGroupAffected).sort(cmpCodePoint),
      roomId: null,
    });
  }
  if (softSubjectMisses > 0) {
    warnings.push({
      type: 'SUBJECT_CLUSTERING',
      severity: 'INFO',
      message: `${softSubjectMisses} adjacent pair(s) share the same subject within soft radius ${rules.softSubjectRadius}.`,
      candidateIds: Array.from(softSubjectAffected).sort(cmpCodePoint),
      roomId: null,
    });
  }

  // Occupancy balance score
  const usedRooms = rooms.filter((r) => r.occupiedCount > 0 && r.usableCount > 0);
  let minPct = 1000;
  let maxPct = 0;
  for (const r of usedRooms) {
    const pct = Math.trunc((r.occupiedCount * 1000) / r.usableCount);
    if (pct < minPct) minPct = pct;
    if (pct > maxPct) maxPct = pct;
  }
  const occSpread = usedRooms.length > 1 ? maxPct - minPct : 0;
  if (occSpread > snapshot.policy.occupancyBalanceTolerancePct * 10) {
    warnings.push({
      type: 'OCCUPANCY_IMBALANCE',
      severity: 'WARN',
      message: `Room occupancy varies from ${Math.trunc(minPct / 10)}% to ${Math.trunc(maxPct / 10)}% across active rooms.`,
      candidateIds: [],
      roomId: null,
    });
  }

  const unusedInActive = usedRooms.reduce((s, r) => s + (r.usableCount - r.occupiedCount), 0);
  const activeCapacity = usedRooms.reduce((s, r) => s + r.usableCount, 0);

  const scores: EngineScores = {
    spreadGroup: softGroupChecks === 0 ? 1000 : Math.max(0, 1000 - Math.trunc((softGroupMisses * 1000) / softGroupChecks)),
    spreadSubject: softSubjectChecks === 0 ? 1000 : Math.max(0, 1000 - Math.trunc((softSubjectMisses * 1000) / softSubjectChecks)),
    balanceOccupancy: Math.max(0, 1000 - occSpread),
    minimiseUnusedCapacity: activeCapacity === 0 ? 1000 : Math.max(0, 1000 - Math.trunc((unusedInActive * 1000) / activeCapacity)),
    accessiblePreference: accessibleNeeded === 0 ? 1000 : Math.trunc((accessibleMatched * 1000) / accessibleNeeded),
    invigilatorBalance: 1000,
    total: 0,
  };

  // Weighted integer average
  const wSum =
    weights.spreadGroup +
    weights.spreadSubject +
    weights.balanceOccupancy +
    weights.minimiseUnusedCapacity +
    weights.accessiblePreference;
  scores.total =
    wSum === 0
      ? 1000
      : Math.trunc(
          (scores.spreadGroup * weights.spreadGroup +
            scores.spreadSubject * weights.spreadSubject +
            scores.balanceOccupancy * weights.balanceOccupancy +
            scores.minimiseUnusedCapacity * weights.minimiseUnusedCapacity +
            scores.accessiblePreference * weights.accessiblePreference) /
            wSum
        );

  // Suppress unused map lint notice while keeping candidate lookup clean
  void candById;

  const outputHash = sha256Hex(canonicalJson(assignments));

  return {
    status: 'SUCCEEDED',
    engineVersion: ENGINE_VERSION,
    validatorVersion: VALIDATOR_VERSION,
    seedPolicy: 'none',
    snapshotHash,
    outputHash,
    assignments,
    warnings,
    scores,
    infeasibility: null,
  };
}
