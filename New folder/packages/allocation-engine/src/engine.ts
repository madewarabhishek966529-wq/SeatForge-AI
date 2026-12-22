import { canonicalizeInput, computeSnapshotHash } from './canonical';
import { Diagnostic, EngineInput, EngineOutput, EngineRoom, EngineSeat, SeatAssignment } from './types';

export const ENGINE_VERSION = '1.0.0';

function isUsable(seat: EngineSeat): boolean {
  return seat.status === 'AVAILABLE' || seat.status === 'ACCESSIBLE';
}

function isAdjacent(a: EngineSeat, b: EngineSeat): boolean {
  return a.roomId === b.roomId && Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function allocate(rawInput: EngineInput): EngineOutput {
  const input = canonicalizeInput(rawInput);
  const inputSnapshotHash = computeSnapshotHash(input);
  const diagnostics: Diagnostic[] = [];

  const allUsableSeats: Array<{ seat: EngineSeat; room: EngineRoom }> = [];
  for (const room of input.rooms) {
    for (const seat of room.seats) {
      if (isUsable(seat)) allUsableSeats.push({ seat, room });
    }
  }

  if (input.candidates.length > allUsableSeats.length) {
    const shortfall = input.candidates.length - allUsableSeats.length;
    diagnostics.push({
      code: 'H_CAPACITY_SHORTFALL',
      severity: 'HARD',
      message: `Need ${input.candidates.length} seats but only ${allUsableSeats.length} usable seats exist (shortfall: ${shortfall}).`,
      affectedIds: input.candidates.map((c) => c.registrationId),
    });
    return {
      engineVersion: ENGINE_VERSION,
      inputSnapshotHash,
      isFeasible: false,
      assignments: [],
      unassigned: input.candidates.map((c) => ({
        registrationId: c.registrationId,
        reason: 'INSUFFICIENT_CAPACITY',
      })),
      softScore: 0,
      diagnostics,
    };
  }

  const orderedCandidates = [...input.candidates].sort((a, b) => {
    if (a.requiresAccessibleSeat !== b.requiresAccessibleSeat) {
      return a.requiresAccessibleSeat ? -1 : 1;
    }
    if (a.groupCode !== b.groupCode) return a.groupCode.localeCompare(b.groupCode);
    if (a.subjectCode !== b.subjectCode) return a.subjectCode.localeCompare(b.subjectCode);
    return a.registrationId.localeCompare(b.registrationId);
  });

  const usedSeats = new Set<string>();
  const seatToCandidate = new Map<string, { groupCode: string; subjectCode: string; seat: EngineSeat }>();
  const assignments: SeatAssignment[] = [];
  const unassigned: Array<{ registrationId: string; reason: string }> = [];
  let accessibleMatches = 0;

  for (const cand of orderedCandidates) {
    let chosen: { seat: EngineSeat; room: EngineRoom } | null = null;

    for (const slot of allUsableSeats) {
      if (usedSeats.has(slot.seat.seatId)) continue;
      if (slot.room.eligibleSubjects && !slot.room.eligibleSubjects.includes(cand.subjectCode)) {
        continue;
      }

      if (cand.requiresAccessibleSeat && slot.seat.status !== 'ACCESSIBLE' && chosen !== null) {
        continue;
      }

      let conflict = false;
      for (const assignedInfo of seatToCandidate.values()) {
        if (!isAdjacent(slot.seat, assignedInfo.seat)) continue;
        if (input.config.separateSameGroupAdjacent && assignedInfo.groupCode === cand.groupCode) {
          conflict = true;
          break;
        }
        if (input.config.separateSameSubjectAdjacent && assignedInfo.subjectCode === cand.subjectCode) {
          conflict = true;
          break;
        }
      }
      if (conflict) continue;

      chosen = slot;
      if (!cand.requiresAccessibleSeat || slot.seat.status === 'ACCESSIBLE') {
        break;
      }
    }

    if (!chosen) {
      unassigned.push({ registrationId: cand.registrationId, reason: 'NO_VALID_SEAT_MATCHING_CONSTRAINTS' });
      diagnostics.push({
        code: 'H_NO_ELIGIBLE_SEAT',
        severity: 'HARD',
        message: `No eligible non-conflicting seat found for candidate ${cand.registrationId}.`,
        affectedIds: [cand.registrationId],
      });
    } else {
      usedSeats.add(chosen.seat.seatId);
      seatToCandidate.set(chosen.seat.seatId, {
        groupCode: cand.groupCode,
        subjectCode: cand.subjectCode,
        seat: chosen.seat,
      });
      if (cand.requiresAccessibleSeat && chosen.seat.status === 'ACCESSIBLE') {
        accessibleMatches++;
      }
      assignments.push({
        registrationId: cand.registrationId,
        candidateId: cand.candidateId,
        roomId: chosen.room.roomId,
        seatId: chosen.seat.seatId,
        seatCode: chosen.seat.seatCode,
      });
    }
  }

  const isFeasible = unassigned.length === 0;
  const softScore = assignments.length === 0 ? 0 : Number(((assignments.length + accessibleMatches * 0.5) / input.candidates.length).toFixed(4));

  return {
    engineVersion: ENGINE_VERSION,
    inputSnapshotHash,
    isFeasible,
    assignments,
    unassigned,
    softScore,
    diagnostics,
  };
}
