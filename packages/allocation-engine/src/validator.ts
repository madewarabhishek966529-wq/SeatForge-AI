import { VALIDATOR_VERSION } from './engine';
import type {
  AllocationEngineOutput,
  AllocationSnapshot,
  AllocationValidationReport,
  RosterEngineOutput,
  RosterSnapshot,
  RosterValidationReport,
  RosterViolation,
  SnapshotCandidate,
  SnapshotRoom,
  ValidationViolation,
} from './types';

const MAX_VIOLATIONS = 200;

/** Parse ISO 8601 UTC timestamp to integer milliseconds without using Date.now(). */
function isoToMs(iso: string): number {
  return Date.parse(iso);
}

/**
 * Independent allocation validator.
 * Rebuilds every lookup from the raw snapshot without reusing engine internals.
 */
export function validateAllocation(
  snapshot: AllocationSnapshot,
  output: AllocationEngineOutput
): AllocationValidationReport {
  const violations: ValidationViolation[] = [];
  const push = (v: ValidationViolation) => {
    if (violations.length < MAX_VIOLATIONS) violations.push(v);
  };

  if (output.status === 'INFEASIBLE') {
    if (output.assignments.length > 0) {
      push({
        rule: 'CAPACITY_BLOCKED_SEATS',
        message: 'INFEASIBLE output must not contain partial assignments.',
        candidateIds: output.assignments.map((a) => a.candidateId),
        roomId: null,
      });
    }
    return {
      result: violations.length === 0 ? 'PASS' : 'FAIL',
      validatorVersion: VALIDATOR_VERSION,
      violations,
      truncated: false,
    };
  }

  const candMap = new Map<string, SnapshotCandidate>();
  for (const c of snapshot.candidates) candMap.set(c.candidateId, c);

  const roomMap = new Map<string, SnapshotRoom>();
  const seatStateMap = new Map<string, string>();
  for (const r of snapshot.rooms) {
    roomMap.set(r.id, r);
    for (const s of r.seats) {
      seatStateMap.set(`${r.id}:${s.row}:${s.column}`, s.state);
    }
  }

  const subjectRooms = new Map<string, Set<string>>();
  for (const sr of snapshot.config.subjectRooms) {
    subjectRooms.set(sr.subjectCode, new Set(sr.roomIds));
  }

  const seenCandidates = new Set<string>();
  const seatOccupant = new Map<string, SnapshotCandidate>();
  const roomAssignments = new Map<string, Array<{ row: number; column: number; cand: SnapshotCandidate }>>();

  for (const a of output.assignments) {
    if (seenCandidates.has(a.candidateId)) {
      push({
        rule: 'SINGLE_ASSIGNMENT',
        message: `Candidate ${a.candidateId} is assigned more than once.`,
        candidateIds: [a.candidateId],
        roomId: a.roomId,
        row: a.row,
        column: a.column,
      });
      continue;
    }
    seenCandidates.add(a.candidateId);

    const cand = candMap.get(a.candidateId);
    if (!cand) {
      push({
        rule: 'SUBJECT_SESSION_RELEVANCE',
        message: `Assignment references unknown candidate ${a.candidateId}.`,
        candidateIds: [a.candidateId],
        roomId: a.roomId,
      });
      continue;
    }

    if (cand.subjectCode !== a.subjectCode) {
      push({
        rule: 'SUBJECT_SESSION_RELEVANCE',
        message: `Candidate ${a.candidateId} assigned under wrong subject ${a.subjectCode} (expected ${cand.subjectCode}).`,
        candidateIds: [a.candidateId],
        roomId: a.roomId,
      });
    }

    const room = roomMap.get(a.roomId);
    if (!room) {
      push({
        rule: 'USABLE_SEAT_ELIGIBLE_ROOM',
        message: `Candidate ${a.candidateId} assigned to unknown room ${a.roomId}.`,
        candidateIds: [a.candidateId],
        roomId: a.roomId,
      });
      continue;
    }

    if (a.row < 0 || a.row >= room.rows || a.column < 0 || a.column >= room.columns) {
      push({
        rule: 'CAPACITY_BLOCKED_SEATS',
        message: `Seat (${a.row},${a.column}) is out of bounds for room ${room.name}.`,
        candidateIds: [a.candidateId],
        roomId: room.id,
        row: a.row,
        column: a.column,
      });
      continue;
    }

    const state = seatStateMap.get(`${room.id}:${a.row}:${a.column}`) ?? 'USABLE';
    if (state === 'BLOCKED' || state === 'RESERVED') {
      push({
        rule: 'CAPACITY_BLOCKED_SEATS',
        message: `Candidate ${a.candidateId} placed on ${state} seat (${a.row},${a.column}) in ${room.name}.`,
        candidateIds: [a.candidateId],
        roomId: room.id,
        row: a.row,
        column: a.column,
      });
    }

    const allowedRooms = subjectRooms.get(cand.subjectCode);
    if (!allowedRooms || !allowedRooms.has(room.id)) {
      push({
        rule: 'USABLE_SEAT_ELIGIBLE_ROOM',
        message: `Room ${room.name} is not eligible for subject ${cand.subjectCode}.`,
        candidateIds: [a.candidateId],
        roomId: room.id,
      });
    }

    const seatKey = `${room.id}:${a.row}:${a.column}`;
    const existing = seatOccupant.get(seatKey);
    if (existing) {
      push({
        rule: 'SINGLE_OCCUPANT',
        message: `Seat (${a.row},${a.column}) in ${room.name} is assigned to both ${existing.candidateId} and ${a.candidateId}.`,
        candidateIds: [existing.candidateId, a.candidateId],
        roomId: room.id,
        row: a.row,
        column: a.column,
      });
    } else {
      seatOccupant.set(seatKey, cand);
    }

    const list = roomAssignments.get(room.id) ?? [];
    list.push({ row: a.row, column: a.column, cand });
    roomAssignments.set(room.id, list);
  }

  // Completeness check for SUCCEEDED runs
  for (const c of snapshot.candidates) {
    if (!seenCandidates.has(c.candidateId)) {
      push({
        rule: 'SINGLE_ASSIGNMENT',
        message: `Candidate ${c.candidateId} is missing from assignments in a SUCCEEDED run.`,
        candidateIds: [c.candidateId],
        roomId: null,
      });
    }
  }

  // Hard separation rules check per room
  const hardRules = snapshot.config.rules.filter((r) => r.severity === 'HARD');
  if (hardRules.length > 0) {
    for (const [roomId, entries] of roomAssignments.entries()) {
      for (let i = 0; i < entries.length; i++) {
        const e1 = entries[i]!;
        for (let j = i + 1; j < entries.length; j++) {
          const e2 = entries[j]!;
          const dist = Math.abs(e1.row - e2.row) + Math.abs(e1.column - e2.column);
          for (const rule of hardRules) {
            if (dist > Math.max(1, rule.radius)) continue;
            if (
              rule.type === 'SAME_GROUP' &&
              e1.cand.group !== null &&
              e2.cand.group !== null &&
              e1.cand.group === e2.cand.group
            ) {
              push({
                rule: 'HARD_SEPARATION',
                message: `Same-group candidates ${e1.cand.candidateId} and ${e2.cand.candidateId} are within distance ${dist} (limit ${rule.radius}).`,
                candidateIds: [e1.cand.candidateId, e2.cand.candidateId],
                roomId,
                row: e1.row,
                column: e1.column,
              });
            } else if (rule.type === 'SAME_SUBJECT' && e1.cand.subjectCode === e2.cand.subjectCode) {
              push({
                rule: 'HARD_SEPARATION',
                message: `Same-subject candidates ${e1.cand.candidateId} and ${e2.cand.candidateId} are within distance ${dist} (limit ${rule.radius}).`,
                candidateIds: [e1.cand.candidateId, e2.cand.candidateId],
                roomId,
                row: e1.row,
                column: e1.column,
              });
            } else if (
              rule.type === 'CANDIDATE_PAIR' &&
              rule.candidateIdA &&
              rule.candidateIdB &&
              ((e1.cand.candidateId === rule.candidateIdA && e2.cand.candidateId === rule.candidateIdB) ||
                (e1.cand.candidateId === rule.candidateIdB && e2.cand.candidateId === rule.candidateIdA))
            ) {
              push({
                rule: 'HARD_SEPARATION',
                message: `Restricted pair ${e1.cand.candidateId} and ${e2.cand.candidateId} are within distance ${dist} (limit ${rule.radius}).`,
                candidateIds: [e1.cand.candidateId, e2.cand.candidateId],
                roomId,
                row: e1.row,
                column: e1.column,
              });
            }
          }
        }
      }
    }
  }

  return {
    result: violations.length === 0 ? 'PASS' : 'FAIL',
    validatorVersion: VALIDATOR_VERSION,
    violations,
    truncated: violations.length >= MAX_VIOLATIONS,
  };
}

/** Independent invigilator roster validator. */
export function validateRoster(
  snapshot: RosterSnapshot,
  output: Pick<RosterEngineOutput, 'duties'>
): RosterValidationReport {
  const violations: RosterViolation[] = [];
  const invMap = new Map(snapshot.invigilators.map((i) => [i.userId, i]));
  const roomMap = new Map(snapshot.rooms.map((r) => [r.roomId, r]));
  const seenPairs = new Set<string>();
  const roomCounts = new Map<string, number>();
  const invWindows = new Map<string, Array<{ startMs: number; endMs: number }>>();
  const minGapMs = Math.max(0, snapshot.policy.minDutyGapMinutes) * 60_000;

  for (const inv of snapshot.invigilators) {
    invWindows.set(
      inv.userId,
      inv.existingDuties.map((d) => ({ startMs: isoToMs(d.startsAt), endMs: isoToMs(d.endsAt) }))
    );
  }

  const sessStartMs = isoToMs(snapshot.session.startsAt);
  const sessEndMs = isoToMs(snapshot.session.endsAt);

  for (const duty of output.duties) {
    const inv = invMap.get(duty.invigilatorId);
    if (!inv) {
      violations.push({
        code: 'UNKNOWN_INVIGILATOR',
        message: `Unknown invigilator ${duty.invigilatorId}.`,
        invigilatorId: duty.invigilatorId,
      });
      continue;
    }
    const room = roomMap.get(duty.roomId);
    if (!room) {
      violations.push({
        code: 'UNKNOWN_ROOM',
        message: `Unknown room ${duty.roomId}.`,
        roomId: duty.roomId,
      });
      continue;
    }

    const pairKey = `${duty.invigilatorId}:${duty.roomId}`;
    if (seenPairs.has(pairKey)) {
      violations.push({
        code: 'DUPLICATE_DUTY',
        message: `Invigilator ${inv.userName} is assigned twice to room ${room.roomName}.`,
        invigilatorId: duty.invigilatorId,
        roomId: duty.roomId,
      });
      continue;
    }
    seenPairs.add(pairKey);

    const dStart = isoToMs(duty.startsAt);
    const dEnd = isoToMs(duty.endsAt);
    const isCovered = inv.availability.some(
      (w) => isoToMs(w.startsAt) <= dStart && isoToMs(w.endsAt) >= dEnd
    );
    if (!isCovered) {
      violations.push({
        code: 'NOT_AVAILABLE',
        message: `Invigilator ${inv.userName} has no availability covering ${duty.startsAt} - ${duty.endsAt}.`,
        invigilatorId: duty.invigilatorId,
        roomId: duty.roomId,
      });
    }

    const windows = invWindows.get(duty.invigilatorId) ?? [];
    for (const w of windows) {
      const overlaps = dStart < w.endMs && w.startMs < dEnd;
      if (overlaps) {
        violations.push({
          code: 'OVERLAPPING_DUTY',
          message: `Invigilator ${inv.userName} has an overlapping duty during this session.`,
          invigilatorId: duty.invigilatorId,
          roomId: duty.roomId,
        });
        break;
      }
      if (minGapMs > 0) {
        const gap = dStart >= w.endMs ? dStart - w.endMs : w.startMs - dEnd;
        if (gap < minGapMs) {
          violations.push({
            code: 'MIN_GAP_VIOLATION',
            message: `Invigilator ${inv.userName} violates minimum duty gap (${snapshot.policy.minDutyGapMinutes}m).`,
            invigilatorId: duty.invigilatorId,
            roomId: duty.roomId,
          });
          break;
        }
      }
    }

    windows.push({ startMs: dStart, endMs: dEnd });
    invWindows.set(duty.invigilatorId, windows);
    roomCounts.set(duty.roomId, (roomCounts.get(duty.roomId) ?? 0) + 1);
  }

  // Max duties per day check (same UTC date as session)
  const sessionDay = snapshot.session.startsAt.slice(0, 10);
  for (const inv of snapshot.invigilators) {
    const existingSameDay = inv.existingDuties.filter((d) => d.startsAt.slice(0, 10) === sessionDay).length;
    const assignedCount = output.duties.filter((d) => d.invigilatorId === inv.userId).length;
    if (existingSameDay + assignedCount > snapshot.policy.maxDutiesPerDay) {
      violations.push({
        code: 'MAX_DUTIES_EXCEEDED',
        message: `Invigilator ${inv.userName} exceeds max duties per day (${existingSameDay + assignedCount}/${snapshot.policy.maxDutiesPerDay}).`,
        invigilatorId: inv.userId,
      });
    }
  }

  // Room staffing requirement check
  void sessStartMs;
  void sessEndMs;
  const spi = Math.max(1, snapshot.policy.seatsPerInvigilator);
  for (const room of snapshot.rooms) {
    if (room.occupiedCount <= 0) continue;
    const required = Math.max(1, Math.ceil(room.occupiedCount / spi));
    const assigned = roomCounts.get(room.roomId) ?? 0;
    if (assigned < required) {
      violations.push({
        code: 'STAFFING_SHORTFALL',
        message: `Room ${room.roomName} needs ${required} invigilator(s) for ${room.occupiedCount} candidate(s) but has ${assigned}.`,
        roomId: room.roomId,
      });
    }
  }

  return {
    result: violations.length === 0 ? 'PASS' : 'FAIL',
    validatorVersion: VALIDATOR_VERSION,
    violations,
  };
}
