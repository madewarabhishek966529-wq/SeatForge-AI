# SeatForge - RBAC Matrix
Version 1.0 | Generated from `openapi.yaml` (`x-roles`) so the matrix and contract cannot drift. Covers 77 operations x 4 roles. Source requirements: R-002, R-036.

## Legend
| Symbol | Meaning |
|---|---|
| Y | Allowed |
| - | Denied: 403 FORBIDDEN (or 404 NOT_FOUND where existence must not leak) |
| own | Allowed only for the caller's own records (see scope rules) |
| pub | Allowed only for published data: sessions that have an ACTIVE version, and published versions (never drafts, runs or imports) |
| public | No authentication required |

## Scope rules
1. **own (Invigilator):** availability windows where `userId` equals the caller; `getVersionRoomPlan` only for rooms where the caller has a duty in the ACTIVE version, returning candidateId, fullName, subjectCode and seat for that room only; `downloadVersionExport` only for `INVIGILATOR_ROSTER`, filtered to the caller's duties; `listMyDuties` returns only the caller's duties. Violations return 403 (known resource, wrong owner) or 404 (resource hidden).
2. **pub (Viewer/Auditor):** sees `listSessions`, `getSession`, subjects, versions, assignments, rosters, room plans and exports only for sessions with an ACTIVE version and only for published versions. Drafts, runs, imports and configuration return 404.
3. **Administrator reads, Coordinator writes:** Administrators can read candidates, configs, runs and rosters but cannot import, configure, run, roster, publish or export drafts (separation of duties, PM D-008 / OPQ-18).
4. **Authorization order:** authenticate -> must-change-password gate -> CSRF (non-GET) -> role check -> scope check -> validation -> business rules. Role checks happen before any body parsing that could reveal data.
5. **Deactivation:** a deactivated user's server-side sessions are deleted in the same transaction, so access ends on the next request (requirement: <= 60 s).
6. **must-change-password:** until `changePassword` succeeds only `changePassword`, `getCurrentUser` and `logout` are allowed (AUTH_PASSWORD_CHANGE_REQUIRED).
7. **Audit:** every state-changing operation, every export download, and every denied privileged call is written to the audit log (see `x-audit-action` in openapi.yaml).

## Matrix
| operationId | Endpoint | ADMINISTRATOR | EXAM_COORDINATOR | INVIGILATOR | VIEWER_AUDITOR |
|---|---|---|---|---|---|
| login | POST /api/v1/auth/login | public | public | public | public |
| logout | POST /api/v1/auth/logout | Y | Y | Y | Y |
| getCurrentUser | GET /api/v1/auth/me | Y | Y | Y | Y |
| changePassword | POST /api/v1/auth/password | Y | Y | Y | Y |
| getHealth | GET /api/v1/health | public | public | public | public |
| listUsers | GET /api/v1/users | Y | - | - | - |
| createUser | POST /api/v1/users | Y | - | - | - |
| getUser | GET /api/v1/users/{userId} | Y | - | - | - |
| updateUser | PATCH /api/v1/users/{userId} | Y | - | - | - |
| deactivateUser | POST /api/v1/users/{userId}/deactivate | Y | - | - | - |
| reactivateUser | POST /api/v1/users/{userId}/reactivate | Y | - | - | - |
| listInvigilators | GET /api/v1/invigilators | Y | Y | - | - |
| getInstitutionSettings | GET /api/v1/settings/institution | Y | Y | - | - |
| updateInstitutionSettings | PUT /api/v1/settings/institution | Y | - | - | - |
| listSessions | GET /api/v1/sessions | Y | Y | - | pub |
| createSession | POST /api/v1/sessions | Y | Y | - | - |
| getSession | GET /api/v1/sessions/{sessionId} | Y | Y | - | pub |
| updateSession | PATCH /api/v1/sessions/{sessionId} | Y | Y | - | - |
| archiveSession | POST /api/v1/sessions/{sessionId}/archive | Y | Y | - | - |
| getSessionPipeline | GET /api/v1/sessions/{sessionId}/pipeline | Y | Y | - | - |
| getDashboard | GET /api/v1/dashboard | Y | Y | Y | Y |
| listSubjects | GET /api/v1/sessions/{sessionId}/subjects | Y | Y | - | pub |
| createSubject | POST /api/v1/sessions/{sessionId}/subjects | Y | Y | - | - |
| updateSubject | PATCH /api/v1/sessions/{sessionId}/subjects/{subjectId} | Y | Y | - | - |
| deleteSubject | DELETE /api/v1/sessions/{sessionId}/subjects/{subjectId} | Y | Y | - | - |
| createCandidateImport | POST /api/v1/sessions/{sessionId}/candidate-imports | - | Y | - | - |
| getCandidateImport | GET /api/v1/sessions/{sessionId}/candidate-imports/{importId} | - | Y | - | - |
| listCandidateImportErrors | GET /api/v1/sessions/{sessionId}/candidate-imports/{importId}/errors | - | Y | - | - |
| downloadCandidateImportErrorReport | GET /api/v1/sessions/{sessionId}/candidate-imports/{importId}/error-report | - | Y | - | - |
| commitCandidateImport | POST /api/v1/sessions/{sessionId}/candidate-imports/{importId}/commit | - | Y | - | - |
| cancelCandidateImport | DELETE /api/v1/sessions/{sessionId}/candidate-imports/{importId} | - | Y | - | - |
| listCandidates | GET /api/v1/sessions/{sessionId}/candidates | Y | Y | - | - |
| createCandidate | POST /api/v1/sessions/{sessionId}/candidates | - | Y | - | - |
| getCandidate | GET /api/v1/sessions/{sessionId}/candidates/{candidateId} | Y | Y | - | - |
| updateCandidate | PATCH /api/v1/sessions/{sessionId}/candidates/{candidateId} | - | Y | - | - |
| deleteCandidate | DELETE /api/v1/sessions/{sessionId}/candidates/{candidateId} | - | Y | - | - |
| listRooms | GET /api/v1/rooms | Y | Y | - | - |
| createRoom | POST /api/v1/rooms | Y | - | - | - |
| getRoom | GET /api/v1/rooms/{roomId} | Y | Y | - | - |
| updateRoom | PATCH /api/v1/rooms/{roomId} | Y | - | - | - |
| deleteRoom | DELETE /api/v1/rooms/{roomId} | Y | - | - | - |
| getSeatMap | GET /api/v1/rooms/{roomId}/seat-map | Y | Y | - | - |
| putSeatMap | PUT /api/v1/rooms/{roomId}/seat-map | Y | Y | - | - |
| getAllocationConfig | GET /api/v1/sessions/{sessionId}/allocation-config | Y | Y | - | - |
| putAllocationConfig | PUT /api/v1/sessions/{sessionId}/allocation-config | - | Y | - | - |
| validateAllocationConfig | POST /api/v1/sessions/{sessionId}/allocation-config/validation | - | Y | - | - |
| startAllocationRun | POST /api/v1/sessions/{sessionId}/allocation-runs | - | Y | - | - |
| listAllocationRuns | GET /api/v1/sessions/{sessionId}/allocation-runs | Y | Y | - | - |
| getAllocationRun | GET /api/v1/sessions/{sessionId}/allocation-runs/{runId} | Y | Y | - | - |
| cancelAllocationRun | POST /api/v1/sessions/{sessionId}/allocation-runs/{runId}/cancel | - | Y | - | - |
| listAllocationRunAssignments | GET /api/v1/sessions/{sessionId}/allocation-runs/{runId}/assignments | Y | Y | - | - |
| listAllocationRunWarnings | GET /api/v1/sessions/{sessionId}/allocation-runs/{runId}/warnings | Y | Y | - | - |
| getAllocationRunValidation | GET /api/v1/sessions/{sessionId}/allocation-runs/{runId}/validation | Y | Y | - | - |
| listAvailabilityWindows | GET /api/v1/availability | - | Y | own | - |
| createAvailabilityWindow | POST /api/v1/availability | - | Y | own | - |
| updateAvailabilityWindow | PATCH /api/v1/availability/{windowId} | - | Y | own | - |
| deleteAvailabilityWindow | DELETE /api/v1/availability/{windowId} | - | Y | own | - |
| startRosterRun | POST /api/v1/sessions/{sessionId}/roster-runs | - | Y | - | - |
| listRosterRuns | GET /api/v1/sessions/{sessionId}/roster-runs | Y | Y | - | - |
| getRosterRun | GET /api/v1/sessions/{sessionId}/roster-runs/{rosterRunId} | Y | Y | - | - |
| cancelRosterRun | POST /api/v1/sessions/{sessionId}/roster-runs/{rosterRunId}/cancel | - | Y | - | - |
| addRosterDuty | POST /api/v1/sessions/{sessionId}/roster-runs/{rosterRunId}/duties | - | Y | - | - |
| removeRosterDuty | DELETE /api/v1/sessions/{sessionId}/roster-runs/{rosterRunId}/duties/{dutyId} | - | Y | - | - |
| publishPlan | POST /api/v1/sessions/{sessionId}/versions | - | Y | - | - |
| listPlanVersions | GET /api/v1/sessions/{sessionId}/versions | Y | Y | - | pub |
| getPlanVersion | GET /api/v1/sessions/{sessionId}/versions/{versionNumber} | Y | Y | - | pub |
| listVersionAssignments | GET /api/v1/sessions/{sessionId}/versions/{versionNumber}/assignments | Y | Y | - | pub |
| getVersionRoster | GET /api/v1/sessions/{sessionId}/versions/{versionNumber}/roster | Y | Y | - | pub |
| getVersionRoomPlan | GET /api/v1/sessions/{sessionId}/versions/{versionNumber}/rooms/{roomId} | Y | Y | own | pub |
| startDraftVersion | POST /api/v1/sessions/{sessionId}/drafts | - | Y | - | - |
| getDraftVersion | GET /api/v1/sessions/{sessionId}/drafts | Y | Y | - | - |
| discardDraftVersion | DELETE /api/v1/sessions/{sessionId}/drafts | - | Y | - | - |
| listMyDuties | GET /api/v1/me/duties | - | - | Y | - |
| downloadVersionExport | GET /api/v1/sessions/{sessionId}/versions/{versionNumber}/exports/{exportType} | Y | Y | own | pub |
| downloadDraftExport | GET /api/v1/sessions/{sessionId}/allocation-runs/{runId}/exports/{exportType} | - | Y | - | - |
| listAuditEntries | GET /api/v1/audit-entries | Y | - | - | Y |
| exportAuditEntries | GET /api/v1/audit-entries/export | Y | - | - | Y |

## Summary
| Role | Operations allowed (any level) | Of 77 (2 public) |
|---|---|---|
| ADMINISTRATOR | 49 | |
| EXAM_COORDINATOR | 62 | |
| INVIGILATOR | 11 | |
| VIEWER_AUDITOR | 15 | |

## Conformance with PRD section 6 (permission matrix)
| PRD capability | Operations | Result |
|---|---|---|
| Manage users, roles, settings | listUsers, createUser, getUser, updateUser, deactivateUser, reactivateUser, updateInstitutionSettings | Administrator only, as PRD |
| Create / archive sessions | createSession, updateSession, archiveSession | Administrator, Coordinator, as PRD |
| Create / delete rooms | createRoom, updateRoom, deleteRoom | Administrator only, as PRD |
| Edit seat maps, subjects | putSeatMap, createSubject, updateSubject, deleteSubject | Administrator, Coordinator, as PRD |
| Import / edit candidates | createCandidateImport .. cancelCandidateImport, createCandidate, updateCandidate, deleteCandidate | Coordinator only, as PRD |
| Configure and run allocation | putAllocationConfig, validateAllocationConfig, startAllocationRun, cancelAllocationRun | Coordinator only, as PRD |
| Enter availability | createAvailabilityWindow, updateAvailabilityWindow, deleteAvailabilityWindow | Coordinator all, Invigilator own, as PRD |
| Generate roster | startRosterRun, cancelRosterRun, addRosterDuty, removeRosterDuty | Coordinator only, as PRD |
| Publish | publishPlan, startDraftVersion, discardDraftVersion | Coordinator only, as PRD |
| View drafts | getAllocationRun, listAllocationRunAssignments, getRosterRun, getDraftVersion | Administrator, Coordinator, as PRD |
| View published | listPlanVersions, getPlanVersion, listVersionAssignments, getVersionRoster, getVersionRoomPlan, listMyDuties | all roles within scope, as PRD |
| Export drafts / published | downloadDraftExport / downloadVersionExport | Coordinator / all within scope, as PRD |
| View audit log | listAuditEntries, exportAuditEntries | Administrator, Viewer/Auditor, as PRD |

### Deviations and clarifications (sent to Role 01 for confirmation)
| ID | Deviation | Reason |
|---|---|---|
| DEV-01 | Coordinator may read institution settings (`getInstitutionSettings`) | Needed to show policy defaults on S-08 |
| DEV-02 | Administrator may read candidates (`listCandidates`, `getCandidate`) | PRD lets Administrator view drafts; read-only |
| DEV-03 | Administrator and Coordinator may list invigilators (`listInvigilators`) | Needed for S-10 and S-11 |
| DEV-04 | Administrator may read availability: no. `listAvailabilityWindows` is Coordinator and own-Invigilator only | PRD: Administrator "-" |
