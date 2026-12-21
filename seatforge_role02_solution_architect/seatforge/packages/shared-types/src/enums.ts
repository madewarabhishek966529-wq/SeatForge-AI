// GENERATED from docs/architecture/openapi.yaml v1.0.0 by docs/architecture/tools/build.py. Do not edit by hand; send a change request to Role 02.

export const Role = {
  ADMINISTRATOR: "ADMINISTRATOR",
  EXAM_COORDINATOR: "EXAM_COORDINATOR",
  INVIGILATOR: "INVIGILATOR",
  VIEWER_AUDITOR: "VIEWER_AUDITOR",
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const UserStatus = {
  ACTIVE: "ACTIVE",
  DEACTIVATED: "DEACTIVATED",
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const SessionStatus = {
  DRAFT: "DRAFT",
  ALLOCATED: "ALLOCATED",
  PUBLISHED: "PUBLISHED",
  ARCHIVED: "ARCHIVED",
} as const;
export type SessionStatus = (typeof SessionStatus)[keyof typeof SessionStatus];

export const ImportStatus = {
  PREVIEW_READY: "PREVIEW_READY",
  COMMITTING: "COMMITTING",
  COMMITTED: "COMMITTED",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
  FAILED: "FAILED",
} as const;
export type ImportStatus = (typeof ImportStatus)[keyof typeof ImportStatus];

export const ImportFileType = {
  CSV: "CSV",
  XLSX: "XLSX",
} as const;
export type ImportFileType = (typeof ImportFileType)[keyof typeof ImportFileType];

export const ImportRuleCode = {
  MISSING_REQUIRED: "MISSING_REQUIRED",
  INVALID_FORMAT: "INVALID_FORMAT",
  UNKNOWN_SUBJECT_CODE: "UNKNOWN_SUBJECT_CODE",
  INVALID_FLAG: "INVALID_FLAG",
  VALUE_TOO_LONG: "VALUE_TOO_LONG",
  IMPORT_DUPLICATE_IN_FILE: "IMPORT_DUPLICATE_IN_FILE",
  IMPORT_DUPLICATE_EXISTING: "IMPORT_DUPLICATE_EXISTING",
} as const;
export type ImportRuleCode = (typeof ImportRuleCode)[keyof typeof ImportRuleCode];

export const CandidateAllocationStatus = {
  NOT_ALLOCATED: "NOT_ALLOCATED",
  SEATED_PREVIEW: "SEATED_PREVIEW",
  STALE_PREVIEW: "STALE_PREVIEW",
  SEATED_PUBLISHED: "SEATED_PUBLISHED",
} as const;
export type CandidateAllocationStatus = (typeof CandidateAllocationStatus)[keyof typeof CandidateAllocationStatus];

export const SeatState = {
  USABLE: "USABLE",
  BLOCKED: "BLOCKED",
  RESERVED: "RESERVED",
  ACCESSIBLE: "ACCESSIBLE",
} as const;
export type SeatState = (typeof SeatState)[keyof typeof SeatState];

export const RuleType = {
  SAME_GROUP: "SAME_GROUP",
  SAME_SUBJECT: "SAME_SUBJECT",
  CANDIDATE_PAIR: "CANDIDATE_PAIR",
} as const;
export type RuleType = (typeof RuleType)[keyof typeof RuleType];

export const RuleSeverity = {
  HARD: "HARD",
  SOFT: "SOFT",
} as const;
export type RuleSeverity = (typeof RuleSeverity)[keyof typeof RuleSeverity];

export const ConfigIssueCode = {
  CONFIG_NO_ELIGIBLE_ROOM: "CONFIG_NO_ELIGIBLE_ROOM",
  CONFIG_UNKNOWN_CANDIDATE: "CONFIG_UNKNOWN_CANDIDATE",
  CONFIG_ROOM_NO_USABLE_SEATS: "CONFIG_ROOM_NO_USABLE_SEATS",
  CONFIG_RADIUS_OUT_OF_RANGE: "CONFIG_RADIUS_OUT_OF_RANGE",
  CONFIG_UNKNOWN_SUBJECT: "CONFIG_UNKNOWN_SUBJECT",
  CONFIG_UNKNOWN_ROOM: "CONFIG_UNKNOWN_ROOM",
} as const;
export type ConfigIssueCode = (typeof ConfigIssueCode)[keyof typeof ConfigIssueCode];

export const RunStatus = {
  QUEUED: "QUEUED",
  RUNNING: "RUNNING",
  SUCCEEDED: "SUCCEEDED",
  INFEASIBLE: "INFEASIBLE",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
} as const;
export type RunStatus = (typeof RunStatus)[keyof typeof RunStatus];

export const ValidationResultCode = {
  PASS: "PASS",
  FAIL: "FAIL",
} as const;
export type ValidationResultCode = (typeof ValidationResultCode)[keyof typeof ValidationResultCode];

export const HardRule = {
  SINGLE_ASSIGNMENT: "SINGLE_ASSIGNMENT",
  USABLE_SEAT_ELIGIBLE_ROOM: "USABLE_SEAT_ELIGIBLE_ROOM",
  SINGLE_OCCUPANT: "SINGLE_OCCUPANT",
  CAPACITY_BLOCKED_SEATS: "CAPACITY_BLOCKED_SEATS",
  SUBJECT_SESSION_RELEVANCE: "SUBJECT_SESSION_RELEVANCE",
  HARD_SEPARATION: "HARD_SEPARATION",
} as const;
export type HardRule = (typeof HardRule)[keyof typeof HardRule];

export const InfeasibilityCause = {
  INSUFFICIENT_SEATS: "INSUFFICIENT_SEATS",
  NO_ELIGIBLE_ROOM: "NO_ELIGIBLE_ROOM",
  SEPARATION_UNSATISFIABLE: "SEPARATION_UNSATISFIABLE",
} as const;
export type InfeasibilityCause = (typeof InfeasibilityCause)[keyof typeof InfeasibilityCause];

export const WarningType = {
  SOFT_SEPARATION_MISS: "SOFT_SEPARATION_MISS",
  ACCESSIBLE_SEAT_MISSED: "ACCESSIBLE_SEAT_MISSED",
  OCCUPANCY_IMBALANCE: "OCCUPANCY_IMBALANCE",
  UNUSED_CAPACITY: "UNUSED_CAPACITY",
  GROUP_CLUSTERING: "GROUP_CLUSTERING",
  SUBJECT_CLUSTERING: "SUBJECT_CLUSTERING",
  EXCLUDED_CANDIDATE: "EXCLUDED_CANDIDATE",
} as const;
export type WarningType = (typeof WarningType)[keyof typeof WarningType];

export const WarningSeverity = {
  INFO: "INFO",
  WARN: "WARN",
  HIGH: "HIGH",
} as const;
export type WarningSeverity = (typeof WarningSeverity)[keyof typeof WarningSeverity];

export const VersionStatus = {
  ACTIVE: "ACTIVE",
  SUPERSEDED: "SUPERSEDED",
} as const;
export type VersionStatus = (typeof VersionStatus)[keyof typeof VersionStatus];

export const PublishBlockReason = {
  VALIDATOR_FAIL: "VALIDATOR_FAIL",
  PLAN_STALE: "PLAN_STALE",
  UNSEATED_CANDIDATES: "UNSEATED_CANDIDATES",
  NO_ROSTER: "NO_ROSTER",
  ROSTER_STALE: "ROSTER_STALE",
  ROSTER_CONFLICT: "ROSTER_CONFLICT",
  ROSTER_SHORTFALL: "ROSTER_SHORTFALL",
} as const;
export type PublishBlockReason = (typeof PublishBlockReason)[keyof typeof PublishBlockReason];

export const StepState = {
  NOT_STARTED: "NOT_STARTED",
  IN_PROGRESS: "IN_PROGRESS",
  READY: "READY",
  STALE: "STALE",
  FAILED: "FAILED",
  INFEASIBLE: "INFEASIBLE",
} as const;
export type StepState = (typeof StepState)[keyof typeof StepState];

export const PublishState = {
  NOT_PUBLISHED: "NOT_PUBLISHED",
  DRAFT_OPEN: "DRAFT_OPEN",
  PUBLISHED: "PUBLISHED",
} as const;
export type PublishState = (typeof PublishState)[keyof typeof PublishState];

export const ExportType = {
  SEATING_CHART: "SEATING_CHART",
  CANDIDATE_LIST: "CANDIDATE_LIST",
  ROOM_SUMMARY: "ROOM_SUMMARY",
  INVIGILATOR_ROSTER: "INVIGILATOR_ROSTER",
  ALLOCATION: "ALLOCATION",
} as const;
export type ExportType = (typeof ExportType)[keyof typeof ExportType];

export const ExportFormat = {
  PDF: "PDF",
  CSV: "CSV",
} as const;
export type ExportFormat = (typeof ExportFormat)[keyof typeof ExportFormat];

export const AuditOutcome = {
  SUCCESS: "SUCCESS",
  DENIED: "DENIED",
  FAILED: "FAILED",
} as const;
export type AuditOutcome = (typeof AuditOutcome)[keyof typeof AuditOutcome];

export const HealthState = {
  ok: "ok",
  degraded: "degraded",
  down: "down",
} as const;
export type HealthState = (typeof HealthState)[keyof typeof HealthState];

export const ErrorCode = {
  AUTH_REQUIRED: "AUTH_REQUIRED",
  AUTH_SESSION_EXPIRED: "AUTH_SESSION_EXPIRED",
  AUTH_INVALID_CREDENTIALS: "AUTH_INVALID_CREDENTIALS",
  AUTH_ACCOUNT_LOCKED: "AUTH_ACCOUNT_LOCKED",
  AUTH_ACCOUNT_DISABLED: "AUTH_ACCOUNT_DISABLED",
  AUTH_PASSWORD_POLICY: "AUTH_PASSWORD_POLICY",
  AUTH_PASSWORD_CHANGE_REQUIRED: "AUTH_PASSWORD_CHANGE_REQUIRED",
  CSRF_TOKEN_INVALID: "CSRF_TOKEN_INVALID",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_FAILED: "VALIDATION_FAILED",
  VERSION_CONFLICT: "VERSION_CONFLICT",
  PRECONDITION_REQUIRED: "PRECONDITION_REQUIRED",
  IDEMPOTENCY_KEY_REQUIRED: "IDEMPOTENCY_KEY_REQUIRED",
  IDEMPOTENCY_KEY_REUSED: "IDEMPOTENCY_KEY_REUSED",
  RATE_LIMITED: "RATE_LIMITED",
  INTERNAL_ERROR: "INTERNAL_ERROR",
  USER_EMAIL_EXISTS: "USER_EMAIL_EXISTS",
  LAST_ADMIN: "LAST_ADMIN",
  SESSION_DUPLICATE: "SESSION_DUPLICATE",
  SESSION_ARCHIVED: "SESSION_ARCHIVED",
  SESSION_PUBLISHED_LOCKED: "SESSION_PUBLISHED_LOCKED",
  SUBJECT_CODE_EXISTS: "SUBJECT_CODE_EXISTS",
  SUBJECT_IN_USE: "SUBJECT_IN_USE",
  IMPORT_EMPTY: "IMPORT_EMPTY",
  IMPORT_MALFORMED: "IMPORT_MALFORMED",
  IMPORT_TOO_LARGE: "IMPORT_TOO_LARGE",
  IMPORT_NOT_COMMITTABLE: "IMPORT_NOT_COMMITTABLE",
  IMPORT_COMMIT_FAILED: "IMPORT_COMMIT_FAILED",
  CANDIDATE_ID_EXISTS: "CANDIDATE_ID_EXISTS",
  CANDIDATE_PUBLISHED: "CANDIDATE_PUBLISHED",
  ROOM_DUPLICATE: "ROOM_DUPLICATE",
  ROOM_IN_USE: "ROOM_IN_USE",
  CONFIG_NO_ELIGIBLE_ROOM: "CONFIG_NO_ELIGIBLE_ROOM",
  CONFIG_INVALID: "CONFIG_INVALID",
  ALLOCATION_IN_PROGRESS: "ALLOCATION_IN_PROGRESS",
  PUBLISH_IN_PROGRESS: "PUBLISH_IN_PROGRESS",
  STALE_SNAPSHOT: "STALE_SNAPSHOT",
  RUN_NOT_USABLE: "RUN_NOT_USABLE",
  RUN_NOT_CANCELLABLE: "RUN_NOT_CANCELLABLE",
  AVAILABILITY_OVERLAP: "AVAILABILITY_OVERLAP",
  ROSTER_PREREQUISITE_MISSING: "ROSTER_PREREQUISITE_MISSING",
  ROSTER_CONFLICT: "ROSTER_CONFLICT",
  PUBLISH_BLOCKED: "PUBLISH_BLOCKED",
  PUBLISH_FAILED: "PUBLISH_FAILED",
  DRAFT_EXISTS: "DRAFT_EXISTS",
  NO_DRAFT: "NO_DRAFT",
  EXPORT_FORMAT_UNSUPPORTED: "EXPORT_FORMAT_UNSUPPORTED",
  EXPORT_GENERATION_FAILED: "EXPORT_GENERATION_FAILED",
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
