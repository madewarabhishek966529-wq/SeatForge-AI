import { createHash } from 'crypto';
import { EngineInput } from './types';

export function canonicalizeInput(input: EngineInput): EngineInput {
  return {
    sessionId: input.sessionId,
    config: {
      separateSameGroupAdjacent: input.config.separateSameGroupAdjacent,
      separateSameSubjectAdjacent: input.config.separateSameSubjectAdjacent,
    },
    candidates: [...input.candidates].sort((a, b) =>
      a.registrationId.localeCompare(b.registrationId)
    ),
    rooms: [...input.rooms]
      .map((room) => ({
        ...room,
        eligibleSubjects: room.eligibleSubjects
          ? [...room.eligibleSubjects].sort()
          : undefined,
        seats: [...room.seats].sort((a, b) => {
          if (a.row !== b.row) return a.row - b.row;
          if (a.col !== b.col) return a.col - b.col;
          return a.seatCode.localeCompare(b.seatCode);
        }),
      }))
      .sort((a, b) => a.roomCode.localeCompare(b.roomCode)),
  };
}

export function computeSnapshotHash(input: EngineInput): string {
  const canonical = canonicalizeInput(input);
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}
