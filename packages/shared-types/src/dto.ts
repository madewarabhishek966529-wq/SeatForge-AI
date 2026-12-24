// GENERATED from docs/architecture/openapi.yaml v1.0.0 by docs/architecture/tools/build.py. Do not edit by hand; send a change request to Role 02.

import type {
  Role,
  UserStatus,
  SessionStatus,
  ImportStatus,
  ImportFileType,
  ImportRuleCode,
  CandidateAllocationStatus,
  SeatState,
  RuleType,
  RuleSeverity,
  ConfigIssueCode,
  RunStatus,
  ValidationResultCode,
  HardRule,
  InfeasibilityCause,
  WarningType,
  WarningSeverity,
  VersionStatus,
  PublishBlockReason,
  StepState,
  PublishState,
  ExportType,
  ExportFormat,
  AuditOutcome,
  HealthState,
  ErrorCode,
} from "./enums";

export interface ErrorDetail {
  code?: string;
  message: string;
  field?: string;
  path?: string;
  count?: number;
  entityIds?: string[];
}

export interface ErrorEnvelope {
  error: {
    code: ErrorCode;
    message: string;
    details: ErrorDetail[];
    requestId: string;
  };
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: UserStatus;
  mustChangePassword: boolean;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  mustChangePassword: boolean;
  /** operationIds this role may call (UI gating only; server enforces) */
  permissions: string[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthSession {
  user: CurrentUser;
  csrfToken: string;
  idleTimeoutSeconds: number;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface CreateUserRequest {
  email: string;
  fullName: string;
  role: Role;
}

export interface CreateUserResponse {
  user: User;
  /** Shown once; user must change at first login */
  temporaryPassword: string;
}

export interface UpdateUserRequest {
  fullName?: string;
  role?: Role;
}

export interface InvigilatorSummary {
  id: string;
  fullName: string;
  email: string;
}

export interface PagedUser {
  items: User[];
  page: number;
  pageSize: number;
  total: number;
}

export interface InvigilatorList {
  items: InvigilatorSummary[];
}

export interface SoftWeights {
  spreadGroup: number;
  spreadSubject: number;
  balanceOccupancy: number;
  minimiseUnusedCapacity: number;
  accessiblePreference: number;
  invigilatorBalance: number;
}

export interface PolicyDefaults {
  separationRadius: number;
  sameGroupSeverity: RuleSeverity;
  sameSubjectSeverity: RuleSeverity;
  seatsPerInvigilator: number;
  maxDutiesPerDay: number;
  minDutyGapMinutes: number;
  occupancyBalanceTolerancePct: number;
  softWeights: SoftWeights;
}

export interface InstitutionSettingsInput {
  institutionName: string;
  /** IANA zone, e.g. Asia/Kolkata */
  timeZone: string;
  policy: PolicyDefaults;
}

export interface InstitutionSettings {
  institutionName: string;
  timeZone: string;
  policy: PolicyDefaults;
  version: number;
}

export interface ExamSession {
  id: string;
  name: string;
  examDate: string;
  startsAt: string;
  endsAt: string;
  status: SessionStatus;
  activeVersionNumber: number | null;
  draftVersionNumber: number | null;
  candidateCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSessionRequest {
  name: string;
  startsAt: string;
  endsAt: string;
}

export interface UpdateSessionRequest {
  name?: string;
  startsAt?: string;
  endsAt?: string;
}

export interface PagedExamSession {
  items: ExamSession[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  durationMinutes: number;
  candidateCount: number;
  version: number;
}

export interface CreateSubjectRequest {
  code: string;
  name: string;
  durationMinutes: number;
}

export interface UpdateSubjectRequest {
  name?: string;
  durationMinutes?: number;
}

export interface SubjectList {
  items: Subject[];
}

export interface StepStatus {
  state: StepState;
  runId?: string | null;
}

export interface SessionPipeline {
  sessionId: string;
  name: string;
  examDate: string;
  status: SessionStatus;
  candidateCount: number;
  roomsReady: number;
  allocation: StepStatus;
  roster: StepStatus;
  publish: PublishState;
  activeVersionNumber: number | null;
}

export interface MyDuty {
  sessionId: string;
  sessionName: string;
  versionNumber: number;
  roomId: string;
  roomName: string;
  building: string;
  startsAt: string;
  endsAt: string;
  candidateCount: number;
}

export interface MyDutyList {
  items: MyDuty[];
}

export interface DashboardResponse {
  sessions: SessionPipeline[];
  myDuties: MyDuty[];
}

export interface ImportRowError {
  rowNumber: number;
  column: string | null;
  code: ImportRuleCode;
  message: string;
}

export interface ImportRowPreview {
  rowNumber: number;
  candidateId: string | null;
  fullName: string | null;
  subjectCode: string | null;
  group: string | null;
  accessibilityNeeds: boolean | null;
  email: string | null;
  valid: boolean;
  errors: ImportRowError[];
}

export interface ImportErrorSummaryItem {
  code: ImportRuleCode;
  count: number;
}

export interface ImportPreview {
  importId: string;
  sessionId: string;
  fileName: string;
  fileType: ImportFileType;
  status: ImportStatus;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  previewRows: ImportRowPreview[];
  errorSummary: ImportErrorSummaryItem[];
  createdAt: string;
  expiresAt: string;
}

export interface CandidateImportUpload {
  /** CSV (UTF-8) or XLSX, max 10 MB / 20,000 rows */
  file: unknown;
}

export interface PagedImportRowError {
  items: ImportRowError[];
  page: number;
  pageSize: number;
  total: number;
}

export interface CommitImportRequest {
  mode: "VALID_ROWS_ONLY";
  expectedValidRows: number;
}

export interface CommitImportResult {
  importId: string;
  status: ImportStatus;
  importedCount: number;
  skippedCount: number;
}

export interface Candidate {
  id: string;
  candidateId: string;
  fullName: string;
  subjectId: string;
  subjectCode: string;
  group: string | null;
  accessibilityNeeds: boolean;
  email: string | null;
  allocationStatus: CandidateAllocationStatus;
  version: number;
}

export interface CreateCandidateRequest {
  candidateId: string;
  fullName: string;
  subjectId: string;
  group?: string;
  accessibilityNeeds?: boolean;
  email?: string;
}

export interface UpdateCandidateRequest {
  fullName?: string;
  subjectId?: string;
  group?: string | null;
  accessibilityNeeds?: boolean;
  email?: string | null;
}

export interface PagedCandidate {
  items: Candidate[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Room {
  id: string;
  name: string;
  building: string;
  rows: number;
  columns: number;
  capacity: number;
  usableSeats: number;
  blockedSeats: number;
  reservedSeats: number;
  accessibleSeats: number;
  /** Referenced by a published plan or an active configuration */
  inUse: boolean;
  version: number;
  seatMapVersion: number;
}

export interface CreateRoomRequest {
  name: string;
  building: string;
  rows: number;
  columns: number;
}

export interface UpdateRoomRequest {
  name?: string;
  building?: string;
  rows?: number;
  columns?: number;
}

export interface PagedRoom {
  items: Room[];
  page: number;
  pageSize: number;
  total: number;
}

export interface SeatOverride {
  row: number;
  column: number;
  state: SeatState;
  reservedReason?: string | null;
}

export interface SeatMap {
  roomId: string;
  rows: number;
  columns: number;
  /** Non-USABLE seats only; all others are USABLE */
  seats: SeatOverride[];
  usableCount: number;
  version: number;
}

export interface PutSeatMapRequest {
  seats: SeatOverride[];
}

export interface SeparationRule {
  id?: string;
  type: RuleType;
  severity: RuleSeverity;
  radius: number;
  candidateIdA?: string | null;
  candidateIdB?: string | null;
}

export interface SubjectRoomMapping {
  subjectId: string;
  roomIds: string[];
}

export interface AllocationConfig {
  sessionId: string;
  subjectRooms: SubjectRoomMapping[];
  rules: SeparationRule[];
  weights: SoftWeights;
  version: number;
  updatedAt: string;
}

export interface PutAllocationConfigRequest {
  subjectRooms: SubjectRoomMapping[];
  rules: SeparationRule[];
  weights: SoftWeights;
}

export interface ConfigIssue {
  code: ConfigIssueCode;
  message: string;
  subjectId?: string;
  roomId?: string;
  ruleId?: string;
}

export interface ConfigValidationResult {
  valid: boolean;
  issues: ConfigIssue[];
}

export interface StartAllocationRunRequest {
  configVersion: number;
}

export interface ValidationSummary {
  result: ValidationResultCode;
  validatorVersion: string;
  checkedAt: string;
  violationCount: number;
}

export interface ObjectiveScores {
  total: number;
  spreadGroup: number;
  spreadSubject: number;
  balanceOccupancy: number;
  minimiseUnusedCapacity: number;
  accessiblePreference: number;
  invigilatorBalance: number;
}

export interface Shortfall {
  subjectId?: string | null;
  roomId?: string | null;
  required: number;
  available: number;
  shortfall: number;
}

export interface Infeasibility {
  causes: InfeasibilityCause[];
  totalShortfall: number;
  shortfalls: Shortfall[];
  blockingRuleIds: string[];
  explanation: string;
  suggestions: string[];
}

export interface RunFailure {
  code: string;
  message: string;
}

export interface AllocationRun {
  id: string;
  sessionId: string;
  status: RunStatus;
  stale: boolean;
  configVersion: number;
  snapshotHash: string | null;
  engineVersion: string | null;
  outputHash: string | null;
  validation: ValidationSummary | null;
  scores: ObjectiveScores | null;
  assignedCount: number;
  unassignedCount: number;
  warningCount: number;
  infeasibility: Infeasibility | null;
  failure: RunFailure | null;
  requestedBy: string;
  queuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
}

export interface PagedAllocationRun {
  items: AllocationRun[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Assignment {
  candidateId: string;
  candidateName: string;
  subjectCode: string;
  roomId: string;
  roomName: string;
  row: number;
  column: number;
  accessibleSeat: boolean;
}

export interface PagedAssignment {
  items: Assignment[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Warning {
  type: WarningType;
  severity: WarningSeverity;
  message: string;
  candidateIds: string[];
  roomId: string | null;
}

export interface PagedWarning {
  items: Warning[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Violation {
  rule: HardRule;
  message: string;
  candidateIds: string[];
  roomId: string | null;
  row?: number;
  column?: number;
}

export interface ValidationResult {
  summary: ValidationSummary;
  violations: Violation[];
  truncated: boolean;
}

export interface AvailabilityWindow {
  id: string;
  userId: string;
  userName: string;
  startsAt: string;
  endsAt: string;
  version: number;
}

export interface CreateAvailabilityRequest {
  userId?: string;
  startsAt: string;
  endsAt: string;
}

export interface UpdateAvailabilityRequest {
  startsAt?: string;
  endsAt?: string;
}

export interface PagedAvailabilityWindow {
  items: AvailabilityWindow[];
  page: number;
  pageSize: number;
  total: number;
}

export interface StartRosterRunRequest {
  allocationRunId: string;
}

export interface RosterDuty {
  id: string;
  invigilatorId: string;
  invigilatorName: string;
  roomId: string;
  roomName: string;
  startsAt: string;
  endsAt: string;
  manual: boolean;
}

export interface RosterShortfall {
  roomId: string;
  roomName: string;
  required: number;
  assigned: number;
  shortfall: number;
}

export interface DutyCount {
  invigilatorId: string;
  invigilatorName: string;
  duties: number;
}

export interface RosterStats {
  dutyCounts: DutyCount[];
  maxDuties: number;
  minDuties: number;
  spread: number;
}

export interface RosterRun {
  id: string;
  sessionId: string;
  allocationRunId: string;
  status: RunStatus;
  stale: boolean;
  snapshotHash: string | null;
  engineVersion: string | null;
  outputHash: string | null;
  manuallyAdjusted: boolean;
  validation: ValidationSummary | null;
  duties: RosterDuty[];
  shortfalls: RosterShortfall[];
  stats: RosterStats | null;
  failure: RunFailure | null;
  requestedBy: string;
  queuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface PagedRosterRun {
  items: RosterRun[];
  page: number;
  pageSize: number;
  total: number;
}

export interface AddRosterDutyRequest {
  invigilatorId: string;
  roomId: string;
}

export interface UserRef {
  id: string;
  fullName: string;
}

export interface PublishRequest {
  allocationRunId: string;
  rosterRunId: string;
  notes?: string;
}

export interface PlanVersion {
  sessionId: string;
  versionNumber: number;
  status: VersionStatus;
  planHash: string;
  snapshotHash: string;
  allocationOutputHash: string;
  rosterOutputHash: string;
  engineVersion: string;
  validatorResult: ValidationResultCode;
  publishedBy: UserRef;
  publishedAt: string;
  notes: string | null;
  candidateCount: number;
  roomCount: number;
  warningCount: number;
  scores: ObjectiveScores;
}

export interface PlanVersionList {
  items: PlanVersion[];
}

export interface PagedPlanVersionAssignment {
  items: Assignment[];
  page: number;
  pageSize: number;
  total: number;
}

export interface VersionRoster {
  versionNumber: number;
  duties: RosterDuty[];
}

export interface DraftInfo {
  sessionId: string;
  draftNumber: number;
  basedOnVersionNumber: number;
  createdAt: string;
  createdBy: UserRef;
}

export interface Occupant {
  candidateId: string;
  fullName: string;
  subjectCode: string;
  group: string | null;
}

export interface SeatPlanCell {
  row: number;
  column: number;
  state: SeatState;
  occupant: Occupant | null;
}

export interface RoomPlan {
  versionNumber: number;
  roomId: string;
  roomName: string;
  building: string;
  rows: number;
  columns: number;
  seats: SeatPlanCell[];
  duties: RosterDuty[];
}

export interface AuditEntry {
  id: string;
  occurredAt: string;
  actorId: string | null;
  actorName: string | null;
  actorRole: Role | null;
  /** entity.verb, e.g. candidate.update */
  action: string;
  entityType: string;
  entityId: string | null;
  sessionId: string | null;
  requestId: string;
  outcome: AuditOutcome;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface PagedAuditEntry {
  items: AuditEntry[];
  page: number;
  pageSize: number;
  total: number;
}

export interface HealthStatus {
  status: HealthState;
  version: string;
  engineVersion: string;
  database: HealthState;
}
