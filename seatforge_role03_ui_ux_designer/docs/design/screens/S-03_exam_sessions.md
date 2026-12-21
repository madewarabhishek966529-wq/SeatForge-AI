# S-03 Exam Sessions

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
List, create, edit and archive exam sessions; manage each session's subjects and see its pipeline status.

## Roles allowed
Administrator (full), Exam Coordinator (create/edit sessions they are assigned to, A-09), Viewer/Auditor (read-only, published sessions). Invigilator: no access.

### Role visibility rules
- Invigilator: nav item hidden; route returns forbidden state.
- Viewer: no Create/Edit/Archive controls rendered; sees status and latest published version only.

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Page header + FilterBar (status, date range, search) + DataTable; right Drawer for create/edit with Subjects tab. |
| Tablet (640–1023px) | Table drops 'Created by' and 'Updated' columns (move into row expander); drawer becomes full-height modal sheet. |
| Mobile (<640px) | Table becomes stacked SessionCards (name, date, status Badge, next action); FAB-less: 'Create session' in header overflow and sticky bottom bar. |

## Components
- PageHeader
- FilterBar
- DataTable
- StatusPill
- Drawer
- FormField
- DatePicker
- Tabs (Details | Subjects)
- ConfirmDialog
- Pagination

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Sessions table | `listExamSessions` · `GET /api/v1/sessions` |
| Session detail | `getExamSession` · `GET /api/v1/sessions/{sessionId}` |
| Create | `createExamSession` · `POST /api/v1/sessions` |
| Edit | `updateExamSession` · `PATCH /api/v1/sessions/{sessionId}` |
| Archive | `archiveExamSession` · `POST /api/v1/sessions/{sessionId}/archive` |
| Subjects list | `listSubjects` · `GET /api/v1/sessions/{sessionId}/subjects` |
| Add subject | `createSubject` · `POST /api/v1/sessions/{sessionId}/subjects` |
| Edit subject | `updateSubject` · `PATCH /api/v1/sessions/{sessionId}/subjects/{subjectId}` |

## Actions & interaction
- Create / edit session (name, exam window dates, notes).
- Add / edit subjects (code, name, duration, exam date-time).
- Archive session (ConfirmDialog states consequences; published plans stay immutable).
- Open session workspace → S-04 / S-05 / S-08 via row menu.
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Table skeleton rows (8); header and filters render immediately.
- **Empty** — EmptyState 'No exam sessions' with 'Create session' (permitted roles); filtered-empty variant 'No sessions match filters' with 'Clear filters'.
- **Validation** — Required: name, start/end date, ≥1 subject before import is enabled. End date before start date → inline error. Duplicate session name → inline error from server (`details[]` mapped to fields).
- **Success** — Toast 'Session created' + row highlighted for 3s (not color-only: also announced via live region).
- **Warning** — Archive ConfirmDialog warns about open allocations; sessions with unpublished plan show 'Draft' warning pill.
- **Error** — Mutation failure keeps drawer open with form-level Banner and requestId; list failure shows retry panel.
- **Forbidden** — Role without access sees full-page Forbidden state ('You don't have access to Exam Sessions') with link to S-02.
- **Offline** — Read-only stale list; Create/Edit/Archive disabled with tooltip 'Needs a connection'. Drawer edits in progress are kept in memory and banner explains they are not saved.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
