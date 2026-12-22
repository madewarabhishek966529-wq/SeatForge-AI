export interface EngineCandidate {
  registrationId: string;
  candidateId: string;
  subjectCode: string;
  groupCode: string;
  requiresAccessibleSeat: boolean;
}

export interface EngineSeat {
  seatId: string;
  roomId: string;
  seatCode: string;
  row: number;
  col: number;
  status: 'AVAILABLE' | 'BLOCKED' | 'RESERVED' | 'ACCESSIBLE';
}

export interface EngineRoom {
  roomId: string;
  roomCode: string;
  isAccessible: boolean;
  eligibleSubjects?: string[];
  seats: EngineSeat[];
}

export interface EngineConfig {
  separateSameGroupAdjacent: boolean;
  separateSameSubjectAdjacent: boolean;
}

export interface EngineInput {
  sessionId: string;
  candidates: EngineCandidate[];
  rooms: EngineRoom[];
  config: EngineConfig;
}

export interface SeatAssignment {
  registrationId: string;
  candidateId: string;
  roomId: string;
  seatId: string;
  seatCode: string;
}

export interface Diagnostic {
  code: string;
  severity: 'HARD' | 'SOFT';
  message: string;
  affectedIds: string[];
}

export interface EngineOutput {
  engineVersion: string;
  inputSnapshotHash: string;
  isFeasible: boolean;
  assignments: SeatAssignment[];
  unassigned: Array<{ registrationId: string; reason: string }>;
  softScore: number;
  diagnostics: Diagnostic[];
}

export interface ValidationReport {
  valid: boolean;
  errors: Diagnostic[];
}

export interface RosterInvigilator {
  invigilatorId: string;
  availableSessionIds: string[];
  maxDuties: number;
}

export interface RosterDutySlot {
  slotId: string;
  sessionId: string;
  roomId: string;
  startIso: string;
  endIso: string;
}

export interface RosterOutput {
  engineVersion: string;
  isFeasible: boolean;
  assignments: Array<{ slotId: string; invigilatorId: string }>;
  unassigned: Array<{ slotId: string; reason: string }>;
}
