// GENERATED from docs/architecture/openapi.yaml v1.0.0 by docs/architecture/tools/build.py. Do not edit by hand; send a change request to Role 02.

import type { Role } from "./enums";

export type AccessLevel = "Y" | "own" | "pub" | "public";

export const OPERATIONS = {
  login: { method: "POST", path: "/api/v1/auth/login", module: "auth", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "public", "EXAM_COORDINATOR": "public", "INVIGILATOR": "public", "VIEWER_AUDITOR": "public"} },
  logout: { method: "POST", path: "/api/v1/auth/logout", module: "auth", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "Y", "VIEWER_AUDITOR": "Y"} },
  getCurrentUser: { method: "GET", path: "/api/v1/auth/me", module: "auth", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "Y", "VIEWER_AUDITOR": "Y"} },
  changePassword: { method: "POST", path: "/api/v1/auth/password", module: "auth", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "Y", "VIEWER_AUDITOR": "Y"} },
  getHealth: { method: "GET", path: "/api/v1/health", module: "platform", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "public", "EXAM_COORDINATOR": "public", "INVIGILATOR": "public", "VIEWER_AUDITOR": "public"} },
  listUsers: { method: "GET", path: "/api/v1/users", module: "users", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  createUser: { method: "POST", path: "/api/v1/users", module: "users", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getUser: { method: "GET", path: "/api/v1/users/{userId}", module: "users", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  updateUser: { method: "PATCH", path: "/api/v1/users/{userId}", module: "users", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  deactivateUser: { method: "POST", path: "/api/v1/users/{userId}/deactivate", module: "users", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  reactivateUser: { method: "POST", path: "/api/v1/users/{userId}/reactivate", module: "users", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listInvigilators: { method: "GET", path: "/api/v1/invigilators", module: "users", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getInstitutionSettings: { method: "GET", path: "/api/v1/settings/institution", module: "users", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  updateInstitutionSettings: { method: "PUT", path: "/api/v1/settings/institution", module: "users", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listSessions: { method: "GET", path: "/api/v1/sessions", module: "exam-sessions", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "pub"} },
  createSession: { method: "POST", path: "/api/v1/sessions", module: "exam-sessions", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getSession: { method: "GET", path: "/api/v1/sessions/{sessionId}", module: "exam-sessions", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "pub"} },
  updateSession: { method: "PATCH", path: "/api/v1/sessions/{sessionId}", module: "exam-sessions", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  archiveSession: { method: "POST", path: "/api/v1/sessions/{sessionId}/archive", module: "exam-sessions", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getSessionPipeline: { method: "GET", path: "/api/v1/sessions/{sessionId}/pipeline", module: "exam-sessions", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getDashboard: { method: "GET", path: "/api/v1/dashboard", module: "exam-sessions", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "Y", "VIEWER_AUDITOR": "Y"} },
  listSubjects: { method: "GET", path: "/api/v1/sessions/{sessionId}/subjects", module: "exam-sessions", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "pub"} },
  createSubject: { method: "POST", path: "/api/v1/sessions/{sessionId}/subjects", module: "exam-sessions", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  updateSubject: { method: "PATCH", path: "/api/v1/sessions/{sessionId}/subjects/{subjectId}", module: "exam-sessions", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  deleteSubject: { method: "DELETE", path: "/api/v1/sessions/{sessionId}/subjects/{subjectId}", module: "exam-sessions", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  createCandidateImport: { method: "POST", path: "/api/v1/sessions/{sessionId}/candidate-imports", module: "candidates-import", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getCandidateImport: { method: "GET", path: "/api/v1/sessions/{sessionId}/candidate-imports/{importId}", module: "candidates-import", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listCandidateImportErrors: { method: "GET", path: "/api/v1/sessions/{sessionId}/candidate-imports/{importId}/errors", module: "candidates-import", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  downloadCandidateImportErrorReport: { method: "GET", path: "/api/v1/sessions/{sessionId}/candidate-imports/{importId}/error-report", module: "candidates-import", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  commitCandidateImport: { method: "POST", path: "/api/v1/sessions/{sessionId}/candidate-imports/{importId}/commit", module: "candidates-import", idempotent: true, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  cancelCandidateImport: { method: "DELETE", path: "/api/v1/sessions/{sessionId}/candidate-imports/{importId}", module: "candidates-import", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listCandidates: { method: "GET", path: "/api/v1/sessions/{sessionId}/candidates", module: "candidates-import", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  createCandidate: { method: "POST", path: "/api/v1/sessions/{sessionId}/candidates", module: "candidates-import", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getCandidate: { method: "GET", path: "/api/v1/sessions/{sessionId}/candidates/{candidateId}", module: "candidates-import", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  updateCandidate: { method: "PATCH", path: "/api/v1/sessions/{sessionId}/candidates/{candidateId}", module: "candidates-import", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  deleteCandidate: { method: "DELETE", path: "/api/v1/sessions/{sessionId}/candidates/{candidateId}", module: "candidates-import", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listRooms: { method: "GET", path: "/api/v1/rooms", module: "rooms-seats", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  createRoom: { method: "POST", path: "/api/v1/rooms", module: "rooms-seats", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getRoom: { method: "GET", path: "/api/v1/rooms/{roomId}", module: "rooms-seats", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  updateRoom: { method: "PATCH", path: "/api/v1/rooms/{roomId}", module: "rooms-seats", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  deleteRoom: { method: "DELETE", path: "/api/v1/rooms/{roomId}", module: "rooms-seats", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getSeatMap: { method: "GET", path: "/api/v1/rooms/{roomId}/seat-map", module: "rooms-seats", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  putSeatMap: { method: "PUT", path: "/api/v1/rooms/{roomId}/seat-map", module: "rooms-seats", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getAllocationConfig: { method: "GET", path: "/api/v1/sessions/{sessionId}/allocation-config", module: "allocation", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  putAllocationConfig: { method: "PUT", path: "/api/v1/sessions/{sessionId}/allocation-config", module: "allocation", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  validateAllocationConfig: { method: "POST", path: "/api/v1/sessions/{sessionId}/allocation-config/validation", module: "allocation", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  startAllocationRun: { method: "POST", path: "/api/v1/sessions/{sessionId}/allocation-runs", module: "allocation", idempotent: true, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listAllocationRuns: { method: "GET", path: "/api/v1/sessions/{sessionId}/allocation-runs", module: "allocation", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getAllocationRun: { method: "GET", path: "/api/v1/sessions/{sessionId}/allocation-runs/{runId}", module: "allocation", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  cancelAllocationRun: { method: "POST", path: "/api/v1/sessions/{sessionId}/allocation-runs/{runId}/cancel", module: "allocation", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listAllocationRunAssignments: { method: "GET", path: "/api/v1/sessions/{sessionId}/allocation-runs/{runId}/assignments", module: "allocation", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listAllocationRunWarnings: { method: "GET", path: "/api/v1/sessions/{sessionId}/allocation-runs/{runId}/warnings", module: "allocation", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getAllocationRunValidation: { method: "GET", path: "/api/v1/sessions/{sessionId}/allocation-runs/{runId}/validation", module: "allocation", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listAvailabilityWindows: { method: "GET", path: "/api/v1/availability", module: "roster", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "own", "VIEWER_AUDITOR": "-"} },
  createAvailabilityWindow: { method: "POST", path: "/api/v1/availability", module: "roster", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "own", "VIEWER_AUDITOR": "-"} },
  updateAvailabilityWindow: { method: "PATCH", path: "/api/v1/availability/{windowId}", module: "roster", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "own", "VIEWER_AUDITOR": "-"} },
  deleteAvailabilityWindow: { method: "DELETE", path: "/api/v1/availability/{windowId}", module: "roster", idempotent: false, ifMatch: true, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "own", "VIEWER_AUDITOR": "-"} },
  startRosterRun: { method: "POST", path: "/api/v1/sessions/{sessionId}/roster-runs", module: "roster", idempotent: true, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listRosterRuns: { method: "GET", path: "/api/v1/sessions/{sessionId}/roster-runs", module: "roster", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getRosterRun: { method: "GET", path: "/api/v1/sessions/{sessionId}/roster-runs/{rosterRunId}", module: "roster", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  cancelRosterRun: { method: "POST", path: "/api/v1/sessions/{sessionId}/roster-runs/{rosterRunId}/cancel", module: "roster", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  addRosterDuty: { method: "POST", path: "/api/v1/sessions/{sessionId}/roster-runs/{rosterRunId}/duties", module: "roster", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  removeRosterDuty: { method: "DELETE", path: "/api/v1/sessions/{sessionId}/roster-runs/{rosterRunId}/duties/{dutyId}", module: "roster", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  publishPlan: { method: "POST", path: "/api/v1/sessions/{sessionId}/versions", module: "publishing", idempotent: true, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listPlanVersions: { method: "GET", path: "/api/v1/sessions/{sessionId}/versions", module: "publishing", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "pub"} },
  getPlanVersion: { method: "GET", path: "/api/v1/sessions/{sessionId}/versions/{versionNumber}", module: "publishing", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "pub"} },
  listVersionAssignments: { method: "GET", path: "/api/v1/sessions/{sessionId}/versions/{versionNumber}/assignments", module: "publishing", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "pub"} },
  getVersionRoster: { method: "GET", path: "/api/v1/sessions/{sessionId}/versions/{versionNumber}/roster", module: "publishing", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "pub"} },
  getVersionRoomPlan: { method: "GET", path: "/api/v1/sessions/{sessionId}/versions/{versionNumber}/rooms/{roomId}", module: "publishing", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "own", "VIEWER_AUDITOR": "pub"} },
  startDraftVersion: { method: "POST", path: "/api/v1/sessions/{sessionId}/drafts", module: "publishing", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  getDraftVersion: { method: "GET", path: "/api/v1/sessions/{sessionId}/drafts", module: "publishing", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  discardDraftVersion: { method: "DELETE", path: "/api/v1/sessions/{sessionId}/drafts", module: "publishing", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listMyDuties: { method: "GET", path: "/api/v1/me/duties", module: "publishing", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "-", "INVIGILATOR": "Y", "VIEWER_AUDITOR": "-"} },
  downloadVersionExport: { method: "GET", path: "/api/v1/sessions/{sessionId}/versions/{versionNumber}/exports/{exportType}", module: "exports", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "own", "VIEWER_AUDITOR": "pub"} },
  downloadDraftExport: { method: "GET", path: "/api/v1/sessions/{sessionId}/allocation-runs/{runId}/exports/{exportType}", module: "exports", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "-", "EXAM_COORDINATOR": "Y", "INVIGILATOR": "-", "VIEWER_AUDITOR": "-"} },
  listAuditEntries: { method: "GET", path: "/api/v1/audit-entries", module: "audit", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "Y"} },
  exportAuditEntries: { method: "GET", path: "/api/v1/audit-entries/export", module: "audit", idempotent: false, ifMatch: false, roles: {"ADMINISTRATOR": "Y", "EXAM_COORDINATOR": "-", "INVIGILATOR": "-", "VIEWER_AUDITOR": "Y"} },
} as const;

export type OperationId = keyof typeof OPERATIONS;
export const OPERATION_IDS = Object.keys(OPERATIONS) as OperationId[];

/** Level of access a role has to an operation; undefined when denied. Scope rules for "own" and "pub" are in docs/architecture/RBAC_MATRIX.md. */
export function accessLevel(role: Role, operationId: OperationId): Exclude<AccessLevel, "-"> | undefined {
  const level = (OPERATIONS[operationId].roles as Record<string, string>)[role];
  return level === "-" || level === undefined ? undefined : (level as Exclude<AccessLevel, "-">);
}
export function isAllowed(role: Role, operationId: OperationId): boolean {
  return accessLevel(role, operationId) !== undefined;
}
export function permissionsFor(role: Role): OperationId[] {
  return OPERATION_IDS.filter((id) => isAllowed(role, id));
}
