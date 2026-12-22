import { Diagnostic, EngineInput, EngineOutput, EngineSeat, ValidationReport } from './types';

export function validate(input: EngineInput, output: EngineOutput): ValidationReport {
  const errors: Diagnostic[] = [];
  const candidateMap = new Map(input.candidates.map((c) => [c.registrationId, c]));
  const seatMap = new Map<string, EngineSeat>();
  const roomSubjects = new Map<string, string[] | undefined>();

  for (const room of input.rooms) {
    roomSubjects.set(room.roomId, room.eligibleSubjects);
    for (const seat of room.seats) {
      seatMap.set(seat.seatId, seat);
    }
  }

  const seenCandidates = new Set<string>();
  const seenSeats = new Set<string>();

  for (const a of output.assignments) {
    if (seenCandidates.has(a.registrationId)) {
      errors.push({ code: 'V_DUP_CANDIDATE', severity: 'HARD', message: `Duplicate assignment for ${a.registrationId}`, affectedIds: [a.registrationId] });
    }
    seenCandidates.add(a.registrationId);

    if (seenSeats.has(a.seatId)) {
      errors.push({ code: 'V_SEAT_COLLISION', severity: 'HARD', message: `Seat ${a.seatId} assigned more than once`, affectedIds: [a.seatId] });
    }
    seenSeats.add(a.seatId);

    const seat = seatMap.get(a.seatId);
    const cand = candidateMap.get(a.registrationId);
    if (!seat || !cand) {
      errors.push({ code: 'V_UNKNOWN_ENTITY', severity: 'HARD', message: 'Assignment references unknown seat or candidate', affectedIds: [a.registrationId, a.seatId] });
      continue;
    }

    if (seat.status !== 'AVAILABLE' && seat.status !== 'ACCESSIBLE') {
      errors.push({ code: 'V_UNUSABLE_SEAT', severity: 'HARD', message: `Seat ${seat.seatCode} has status ${seat.status}`, affectedIds: [seat.seatId] });
    }

    const allowed = roomSubjects.get(seat.roomId);
    if (allowed && !allowed.includes(cand.subjectCode)) {
      errors.push({ code: 'V_INELIGIBLE_ROOM', severity: 'HARD', message: `Subject ${cand.subjectCode} not allowed in room ${seat.roomId}`, affectedIds: [a.registrationId, seat.roomId] });
    }
  }

  for (let i = 0; i < output.assignments.length; i++) {
    for (let j = i + 1; j < output.assignments.length; j++) {
      const a1 = output.assignments[i];
      const a2 = output.assignments[j];
      if (!a1 || !a2) continue;
      const s1 = seatMap.get(a1.seatId);
      const s2 = seatMap.get(a2.seatId);
      const c1 = candidateMap.get(a1.registrationId);
      const c2 = candidateMap.get(a2.registrationId);
      if (!s1 || !s2 || !c1 || !c2) continue;
      if (s1.roomId === s2.roomId && Math.abs(s1.row - s2.row) + Math.abs(s1.col - s2.col) === 1) {
        if (input.config.separateSameGroupAdjacent && c1.groupCode === c2.groupCode) {
          errors.push({ code: 'V_GROUP_ADJACENT', severity: 'HARD', message: `Adjacent same-group candidates ${c1.registrationId} and ${c2.registrationId}`, affectedIds: [c1.registrationId, c2.registrationId] });
        }
        if (input.config.separateSameSubjectAdjacent && c1.subjectCode === c2.subjectCode) {
          errors.push({ code: 'V_SUBJECT_ADJACENT', severity: 'HARD', message: `Adjacent same-subject candidates ${c1.registrationId} and ${c2.registrationId}`, affectedIds: [c1.registrationId, c2.registrationId] });
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
