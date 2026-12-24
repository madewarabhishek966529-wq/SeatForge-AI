export type SeatStateCode = 'USABLE' | 'BLOCKED' | 'RESERVED' | 'ACCESSIBLE';
export type RuleTypeCode = 'SAME_GROUP' | 'SAME_SUBJECT' | 'CANDIDATE_PAIR';
export type RuleSeverityCode = 'HARD' | 'SOFT';
export type HardRuleCode =
  | 'SINGLE_ASSIGNMENT'
  | 'USABLE_SEAT_ELIGIBLE_ROOM'
  | 'SINGLE_OCCUPANT'
  | 'CAPACITY_BLOCKED_SEATS'
  | 'SUBJECT_SESSION_RELEVANCE'
  | 'HARD_SEPARATION';
export type InfeasibilityCauseCode =
  | 'INSUFFICIENT_SEATS'
  | 'NO_ELIGIBLE_ROOM'
  | 'SEPARATION_UNSATISFIABLE';
export type WarningTypeCode =
  | 'SOFT_SEPARATION_MISS'
  | 'ACCESSIBLE_SEAT_MISSED'
  | 'OCCUPANCY_IMBALANCE'
  | 'UNUSED_CAPACITY'
  | 'GROUP_CLUSTERING'
  | 'SUBJECT_CLUSTERING'
  | 'EXCLUDED_CANDIDATE';
export type WarningSeverityCode = 'INFO' | 'WARN' | 'HIGH';

export interface SnapshotSoftWeights {
  spreadGroup: number;
  spreadSubject: number;
  balanceOccupancy: number;
  minimiseUnusedCapacity: number;
  accessiblePreference: number;
  invigilatorBalance: number;
}

export interface SnapshotPolicy {
  separationRadius: number;
  seatsPerInvigilator: number;
  maxDutiesPerDay: number;
  minDutyGapMinutes: number;
  occupancyBalanceTolerancePct: number;
}

export interface SnapshotSubject {
  code: string;
  durationMinutes: number;
}

export interface SnapshotCandidate {
  candidateId: string;
  subjectCode: string;
  group: string | null;
  accessibilityNeeds: boolean;
}

export interface SnapshotSeatOverride {
  row: number;
  column: number;
  state: SeatStateCode;
}

export interface SnapshotRoom {
  id: string;
  name: string;
  rows: number;
  columns: number;
  seats: SnapshotSeatOverride[];
}

export interface SnapshotSubjectRooms {
  subjectCode: string;
  roomIds: string[];
}

export interface SnapshotSeparationRule {
  id: string;
  type: RuleTypeCode;
  severity: RuleSeverityCode;
  radius: number;
  candidateIdA: string | null;
  candidateIdB: string | null;
}

export interface AllocationSnapshot {
  schemaVersion: number;
  session: {
    id: string;
    startsAt: string;
    endsAt: string;
  };
  policy: SnapshotPolicy;
  subjects: SnapshotSubject[];
  candidates: SnapshotCandidate[];
  rooms: SnapshotRoom[];
  config: {
    subjectRooms: SnapshotSubjectRooms[];
    rules: SnapshotSeparationRule[];
    weights: SnapshotSoftWeights;
  };
}

export interface EngineAssignment {
  candidateId: string;
  subjectCode: string;
  roomId: string;
  roomName: string;
  row: number;
  column: number;
  accessibleSeat: boolean;
}

export interface EngineWarning {
  type: WarningTypeCode;
  severity: WarningSeverityCode;
  message: string;
  candidateIds: string[];
  roomId: string | null;
}

export interface EngineScores {
  total: number;
  spreadGroup: number;
  spreadSubject: number;
  balanceOccupancy: number;
  minimiseUnusedCapacity: number;
  accessiblePreference: number;
  invigilatorBalance: number;
}

export interface EngineShortfall {
  subjectCode: string | null;
  roomId: string | null;
  required: number;
  available: number;
  shortfall: number;
}

export interface EngineInfeasibility {
  causes: InfeasibilityCauseCode[];
  totalShortfall: number;
  shortfalls: EngineShortfall[];
  blockingRuleIds: string[];
  explanation: string;
  suggestions: string[];
}

export interface AllocationEngineOutput {
  status: 'SUCCEEDED' | 'INFEASIBLE';
  engineVersion: string;
  validatorVersion: string;
  seedPolicy: 'none';
  snapshotHash: string;
  outputHash: string;
  assignments: EngineAssignment[];
  warnings: EngineWarning[];
  scores: EngineScores | null;
  infeasibility: EngineInfeasibility | null;
}

export interface ValidationViolation {
  rule: HardRuleCode;
  message: string;
  candidateIds: string[];
  roomId: string | null;
  row?: number;
  column?: number;
}

export interface AllocationValidationReport {
  result: 'PASS' | 'FAIL';
  validatorVersion: string;
  violations: ValidationViolation[];
  truncated: boolean;
}

export interface RosterTimeWindow {
  startsAt: string;
  endsAt: string;
}

export interface RosterSnapshotInvigilator {
  userId: string;
  userName: string;
  availability: RosterTimeWindow[];
  existingDuties: RosterTimeWindow[];
}

export interface RosterSnapshotRoom {
  roomId: string;
  roomName: string;
  occupiedCount: number;
}

export interface RosterSnapshot {
  schemaVersion: number;
  session: {
    id: string;
    startsAt: string;
    endsAt: string;
  };
  allocationOutputHash: string;
  policy: {
    seatsPerInvigilator: number;
    maxDutiesPerDay: number;
    minDutyGapMinutes: number;
  };
  rooms: RosterSnapshotRoom[];
  invigilators: RosterSnapshotInvigilator[];
}

export interface EngineRosterDuty {
  invigilatorId: string;
  invigilatorName: string;
  roomId: string;
  roomName: string;
  startsAt: string;
  endsAt: string;
}

export interface EngineRosterShortfall {
  roomId: string;
  roomName: string;
  required: number;
  assigned: number;
  shortfall: number;
}

export interface EngineRosterStats {
  dutyCounts: Array<{ invigilatorId: string; invigilatorName: string; duties: number }>;
  maxDuties: number;
  minDuties: number;
  spread: number;
}

export interface RosterEngineOutput {
  status: 'SUCCEEDED' | 'INFEASIBLE';
  engineVersion: string;
  validatorVersion: string;
  snapshotHash: string;
  outputHash: string;
  duties: EngineRosterDuty[];
  shortfalls: EngineRosterShortfall[];
  stats: EngineRosterStats;
}

export interface RosterViolation {
  code:
    | 'DUPLICATE_DUTY'
    | 'UNKNOWN_INVIGILATOR'
    | 'UNKNOWN_ROOM'
    | 'NOT_AVAILABLE'
    | 'OVERLAPPING_DUTY'
    | 'MIN_GAP_VIOLATION'
    | 'MAX_DUTIES_EXCEEDED'
    | 'STAFFING_SHORTFALL';
  message: string;
  invigilatorId?: string;
  roomId?: string;
}

export interface RosterValidationReport {
  result: 'PASS' | 'FAIL';
  validatorVersion: string;
  violations: RosterViolation[];
}
