# HANDOFF TO DEV (Frontend Role 07)

Design contract v1.0. Operations are **ASSUMED (A-02)**; Architect (Role 02) must confirm or rename. Components are defined in `COMPONENTS.md`.

## 1. Screen → component → API mapping
| Screen | Roles | Components | Operations (operationId · method path) |
|---|---|---|---|
| S-01 Login | Unauthenticated users (all four roles sign in here) | AuthCard, TextField, PasswordField, Button, Banner, ThemeToggle | `login` · `POST /api/v1/auth/login`<br>`getCurrentUser` · `GET /api/v1/auth/me` |
| S-02 Dashboard | Administrator, Exam Coordinator, Invigilator, Viewer/Auditor | AppShell, StatCard, PipelineStepper, SessionCard, AttentionList, DutyList, EmptyState, Banner | `getDashboardSummary` · `GET /api/v1/dashboard`<br>`listMyDuties` · `GET /api/v1/me/duties`<br>`listExamSessions` · `GET /api/v1/sessions`<br>`logout` · `POST /api/v1/auth/logout` |
| S-03 Exam Sessions | Administrator (full), Exam Coordinator (create/edit sessions they are assigned to, A-09), Viewer/Auditor (read-only, published sessions) | PageHeader, FilterBar, DataTable, StatusPill, Drawer, FormField, DatePicker, Tabs, ConfirmDialog, Pagination | `listExamSessions` · `GET /api/v1/sessions`<br>`getExamSession` · `GET /api/v1/sessions/{sessionId}`<br>`createExamSession` · `POST /api/v1/sessions`<br>`updateExamSession` · `PATCH /api/v1/sessions/{sessionId}`<br>`archiveExamSession` · `POST /api/v1/sessions/{sessionId}/archive`<br>`listSubjects` · `GET /api/v1/sessions/{sessionId}/subjects`<br>`createSubject` · `POST /api/v1/sessions/{sessionId}/subjects`<br>`updateSubject` · `PATCH /api/v1/sessions/{sessionId}/subjects/{subjectId}` |
| S-04 Candidate Import | Administrator, Exam Coordinator | Stepper, FileDropzone, ColumnMapper, ImportSummary, DataTable, StatusPill, Banner, ProgressBar, Button, ConfirmDialog | `previewCandidateImport` · `POST /api/v1/sessions/{sessionId}/candidate-imports`<br>`commitCandidateImport` · `POST /api/v1/sessions/{sessionId}/candidate-imports/{importId}/commit`<br>`getImportErrorReport` · `GET /api/v1/sessions/{sessionId}/candidate-imports/{importId}/errors`<br>`listSubjects` · `GET /api/v1/sessions/{sessionId}/subjects` |
| S-05 Candidate List | Administrator, Exam Coordinator (view + edit); Viewer/Auditor (read-only, published sessions, A-13) | FilterBar, DataTable, Badge, StatusPill, Drawer, FormField, Pagination, BulkBar | `listCandidates` · `GET /api/v1/sessions/{sessionId}/candidates`<br>`updateCandidate` · `PATCH /api/v1/sessions/{sessionId}/candidates/{candidateId}`<br>`listSubjects` · `GET /api/v1/sessions/{sessionId}/subjects` |
| S-06 Rooms | Administrator (full), Exam Coordinator (view + open editor, may edit seat maps per A-14), Viewer/Auditor (read-only) | PageHeader, FilterBar, RoomCard, ViewToggle, Drawer, FormField, ConfirmDialog, StatusPill | `listRooms` · `GET /api/v1/rooms`<br>`getRoom` · `GET /api/v1/rooms/{roomId}`<br>`createRoom` · `POST /api/v1/rooms`<br>`updateRoom` · `PATCH /api/v1/rooms/{roomId}` |
| S-07 Room Editor / Seat Map | Administrator (full), Exam Coordinator (edit seat states, A-14), Viewer/Auditor (read-only view) | SeatMap, SeatCell, SeatLegend, SeatToolbar, SeatInspector, ZoomControls, Banner, ConfirmDialog, Button, UnsavedChangesGuard | `getSeatMap` · `GET /api/v1/rooms/{roomId}/seat-map`<br>`getRoom` · `GET /api/v1/rooms/{roomId}`<br>`updateSeatMap` · `PUT /api/v1/rooms/{roomId}/seat-map` |
| S-08 Allocation Config | Administrator, Exam Coordinator | Accordion, RoomPicker, ConstraintCard, SeparationRuleEditor, WeightSlider, RunSummaryPanel, Button, Banner, ConfirmDialog | `getAllocationConfig` · `GET /api/v1/sessions/{sessionId}/allocation-config`<br>`updateAllocationConfig` · `PUT /api/v1/sessions/{sessionId}/allocation-config`<br>`listSeparationRules` · `GET /api/v1/sessions/{sessionId}/separation-rules`<br>`createSeparationRule` · `POST /api/v1/sessions/{sessionId}/separation-rules`<br>`deleteSeparationRule` · `DELETE /api/v1/sessions/{sessionId}/separation-rules/{ruleId}`<br>`listRooms` · `GET /api/v1/rooms`<br>`runAllocation` · `POST /api/v1/sessions/{sessionId}/allocations` |
| S-09 Allocation Preview / Results | Administrator, Exam Coordinator (full) | RunMetaBar, Tabs, MetricCard, RoomList, SeatMap, SeatInspector, DataTable, WarningList, InfeasibilityReport, ValidatorBadge, Button | `getAllocation` · `GET /api/v1/sessions/{sessionId}/allocations/{allocationId}`<br>`listAllocationDiagnostics` · `GET /api/v1/sessions/{sessionId}/allocations/{allocationId}/diagnostics`<br>`listCandidates` · `GET /api/v1/sessions/{sessionId}/candidates`<br>`getSeatMap` · `GET /api/v1/rooms/{roomId}/seat-map`<br>`runAllocation` · `POST /api/v1/sessions/{sessionId}/allocations` |
| S-10 Invigilator Availability | Administrator and Exam Coordinator (view/edit all); Invigilator (view/edit own availability only) | AvailabilityMatrix, AvailabilityCell, SegmentedControl, FilterBar, Banner, Button, Legend | `listInvigilatorAvailability` · `GET /api/v1/sessions/{sessionId}/invigilator-availability`<br>`setInvigilatorAvailability` · `PUT /api/v1/sessions/{sessionId}/invigilator-availability/{userId}`<br>`getExamSession` · `GET /api/v1/sessions/{sessionId}` |
| S-11 Roster Preview | Administrator, Exam Coordinator (generate + review) | Tabs, DataTable, ConflictBadge, WorkloadBar, WarningList, Button, DutyList | `getRoster` · `GET /api/v1/sessions/{sessionId}/rosters/{rosterId}`<br>`generateRoster` · `POST /api/v1/sessions/{sessionId}/rosters`<br>`listMyDuties` · `GET /api/v1/me/duties`<br>`listInvigilatorAvailability` · `GET /api/v1/sessions/{sessionId}/invigilator-availability` |
| S-12 Publish / Version History | Administrator, Exam Coordinator (publish); Viewer/Auditor (read-only history and published plans) | ChecklistCard, VersionTimeline, VersionDiffSummary, ConfirmDialog, Badge, Button, Banner | `listPlanVersions` · `GET /api/v1/sessions/{sessionId}/plan-versions`<br>`getPlanVersion` · `GET /api/v1/sessions/{sessionId}/plan-versions/{versionId}`<br>`publishPlan` · `POST /api/v1/sessions/{sessionId}/plan-versions`<br>`getAllocation` · `GET /api/v1/sessions/{sessionId}/allocations/{allocationId}`<br>`getRoster` · `GET /api/v1/sessions/{sessionId}/rosters/{rosterId}` |
| S-13 Export Center | Administrator, Exam Coordinator (generate + download); Viewer/Auditor (download published exports only) | VersionSelect, ExportCard, StatusPill, DataTable, Button, Toast, Banner | `listExports` · `GET /api/v1/sessions/{sessionId}/plan-versions/{versionId}/exports`<br>`createExport` · `POST /api/v1/sessions/{sessionId}/plan-versions/{versionId}/exports`<br>`downloadExport` · `GET /api/v1/exports/{exportId}/download`<br>`listPlanVersions` · `GET /api/v1/sessions/{sessionId}/plan-versions` |
| S-14 Users / Roles | Administrator only | FilterBar, DataTable, Badge, Drawer, FormField, RadioGroup, Switch, ConfirmDialog, Banner | `listUsers` · `GET /api/v1/users`<br>`createUser` · `POST /api/v1/users`<br>`updateUser` · `PATCH /api/v1/users/{userId}` |
| S-15 Audit Log | Administrator (full), Viewer/Auditor (read-only) | FilterBar, DataTable, KeyValueList, Badge, Pagination, Button | `listAuditEvents` · `GET /api/v1/audit-events` |
| S-16 Settings | Administrator (institution settings + personal), all other roles (personal preferences only) | Tabs, FormField, TextField, Select, ThemeToggle, PasswordChangeForm, Switch, Button, Banner | `getSettings` · `GET /api/v1/settings`<br>`updateSettings` · `PATCH /api/v1/settings`<br>`changePassword` · `POST /api/v1/auth/password`<br>`getCurrentUser` · `GET /api/v1/auth/me` |

## 2. Operations catalogue used by the design
| operationId | Method + path |
|---|---|
| `login` | `POST /api/v1/auth/login` |
| `logout` | `POST /api/v1/auth/logout` |
| `getCurrentUser` | `GET /api/v1/auth/me` |
| `changePassword` | `POST /api/v1/auth/password` |
| `getDashboardSummary` | `GET /api/v1/dashboard` |
| `listMyDuties` | `GET /api/v1/me/duties` |
| `listExamSessions` | `GET /api/v1/sessions` |
| `createExamSession` | `POST /api/v1/sessions` |
| `getExamSession` | `GET /api/v1/sessions/{sessionId}` |
| `updateExamSession` | `PATCH /api/v1/sessions/{sessionId}` |
| `archiveExamSession` | `POST /api/v1/sessions/{sessionId}/archive` |
| `listSubjects` | `GET /api/v1/sessions/{sessionId}/subjects` |
| `createSubject` | `POST /api/v1/sessions/{sessionId}/subjects` |
| `updateSubject` | `PATCH /api/v1/sessions/{sessionId}/subjects/{subjectId}` |
| `previewCandidateImport` | `POST /api/v1/sessions/{sessionId}/candidate-imports` |
| `commitCandidateImport` | `POST /api/v1/sessions/{sessionId}/candidate-imports/{importId}/commit` |
| `getImportErrorReport` | `GET /api/v1/sessions/{sessionId}/candidate-imports/{importId}/errors` |
| `listCandidates` | `GET /api/v1/sessions/{sessionId}/candidates` |
| `updateCandidate` | `PATCH /api/v1/sessions/{sessionId}/candidates/{candidateId}` |
| `listRooms` | `GET /api/v1/rooms` |
| `createRoom` | `POST /api/v1/rooms` |
| `getRoom` | `GET /api/v1/rooms/{roomId}` |
| `updateRoom` | `PATCH /api/v1/rooms/{roomId}` |
| `getSeatMap` | `GET /api/v1/rooms/{roomId}/seat-map` |
| `updateSeatMap` | `PUT /api/v1/rooms/{roomId}/seat-map` |
| `listSeparationRules` | `GET /api/v1/sessions/{sessionId}/separation-rules` |
| `createSeparationRule` | `POST /api/v1/sessions/{sessionId}/separation-rules` |
| `deleteSeparationRule` | `DELETE /api/v1/sessions/{sessionId}/separation-rules/{ruleId}` |
| `getAllocationConfig` | `GET /api/v1/sessions/{sessionId}/allocation-config` |
| `updateAllocationConfig` | `PUT /api/v1/sessions/{sessionId}/allocation-config` |
| `runAllocation` | `POST /api/v1/sessions/{sessionId}/allocations` |
| `getAllocation` | `GET /api/v1/sessions/{sessionId}/allocations/{allocationId}` |
| `listAllocationDiagnostics` | `GET /api/v1/sessions/{sessionId}/allocations/{allocationId}/diagnostics` |
| `listInvigilatorAvailability` | `GET /api/v1/sessions/{sessionId}/invigilator-availability` |
| `setInvigilatorAvailability` | `PUT /api/v1/sessions/{sessionId}/invigilator-availability/{userId}` |
| `generateRoster` | `POST /api/v1/sessions/{sessionId}/rosters` |
| `getRoster` | `GET /api/v1/sessions/{sessionId}/rosters/{rosterId}` |
| `publishPlan` | `POST /api/v1/sessions/{sessionId}/plan-versions` |
| `listPlanVersions` | `GET /api/v1/sessions/{sessionId}/plan-versions` |
| `getPlanVersion` | `GET /api/v1/sessions/{sessionId}/plan-versions/{versionId}` |
| `createExport` | `POST /api/v1/sessions/{sessionId}/plan-versions/{versionId}/exports` |
| `listExports` | `GET /api/v1/sessions/{sessionId}/plan-versions/{versionId}/exports` |
| `downloadExport` | `GET /api/v1/exports/{exportId}/download` |
| `listUsers` | `GET /api/v1/users` |
| `createUser` | `POST /api/v1/users` |
| `updateUser` | `PATCH /api/v1/users/{userId}` |
| `listAuditEvents` | `GET /api/v1/audit-events` |
| `getSettings` | `GET /api/v1/settings` |
| `updateSettings` | `PATCH /api/v1/settings` |

Unused-by-screens operations: none.

## 3. Implementation notes
- Tokens: load `TOKENS.json` into CSS variables (`--sf-color-*`); theme switch via `data-theme` on `<html>`; default follows `prefers-color-scheme`.
- Routing: one route per screen ID (e.g., `/sessions`, `/sessions/:id/import`); route guards use `getCurrentUser` role; forbidden state is rendered inside the AppShell, not a bare 403 page.
- Server-driven lists: pagination, sorting and filtering are server-side; keep filters in the URL query string (no PII in URLs).
- Errors: map the API error envelope `{error:{code,message,details,requestId}}`; `details[]` entries with a field path bind to FormField errors.
- Seat map: virtualize cells above ~400 seats; implement keyboard model exactly as in `SEAT_MAP_SPEC.md`; seat state enum is the contract `seatEncoding` in TOKENS.json.
- Long-running calls (`runAllocation`, `generateRoster`, `createExport`): poll or stream per Architect decision; the UI contract is a status of Queued → Running → Succeeded|Failed|Infeasible (A-22).
- Do not build any control not specified here (see non-goals: online exam delivery, proctoring, grading, payments, AI-generated seating, manual drag-reassign of seats).

## 4. Open UX questions
1. Should Coordinators be allowed to edit seat maps, or Admin only? (A-14)
2. Is manual seat override after allocation wanted? Design assumes **no** (non-goal: non-deterministic plans).
3. Can Viewer/Auditor see candidate names in published plans, or roll numbers only? (A-13)
4. Password reset / invite mechanism for S-01/S-14? (A-07)
5. Maximum import file size and row count? (A-10)
6. Is partial import (valid rows only) permitted? (A-11)
7. Should Invigilators be able to download their own duty slip? Design assumes view-only.
8. Languages: English only in P0, or Hindi/Marathi? Layout leaves 30% text expansion (A-23).
