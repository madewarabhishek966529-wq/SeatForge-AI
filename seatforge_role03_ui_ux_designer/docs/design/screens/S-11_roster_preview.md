# S-11 Roster Preview

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Show the generated invigilator roster per room and time slot, with conflicts and workload balance, before publish.

## Roles allowed
Administrator, Exam Coordinator (generate + review). Invigilator: 'My duties' view only (own rows). Viewer/Auditor: read-only, published rosters only.

### Role visibility rules
- Invigilator: only own assignments (date, room, time, exam, reporting time); no candidate data, no other invigilators.
- Viewer: read-only published roster.

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Tabs: By room · By invigilator · Workload. Table with conflict column; right panel with workload bar chart (with value labels). |
| Tablet (640–1023px) | Single pane; workload under table. |
| Mobile (<640px) | Cards per duty (Invigilator) or per room (Coordinator); workload as sortable list with numbers. |

## Components
- Tabs
- DataTable
- ConflictBadge
- WorkloadBar (with numeric labels + pattern)
- WarningList
- Button (Regenerate, Continue to publish)
- DutyList

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Roster | `getRoster` · `GET /api/v1/sessions/{sessionId}/rosters/{rosterId}` |
| Generate / regenerate | `generateRoster` · `POST /api/v1/sessions/{sessionId}/rosters` |
| Invigilator's own duties | `listMyDuties` · `GET /api/v1/me/duties` |
| Availability context | `listInvigilatorAvailability` · `GET /api/v1/sessions/{sessionId}/invigilator-availability` |

## Actions & interaction
- Generate / regenerate roster (deterministic; shows engine version).
- Filter by room/invigilator/date.
- Open conflict → explains (double booking, unavailable, workload cap).
- Continue to publish (→ S-12) disabled while hard conflicts exist.
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Generation: ProgressBar 'Building roster…'; table skeleton.
- **Empty** — No roster generated: EmptyState 'Generate roster' (permitted roles). Invigilator: 'No duties assigned to you yet'.
- **Validation** — Hard conflicts (double booking, assigned while unavailable) shown as error rows with x icon + text and block publish; roster validator status Badge like S-09.
- **Success** — Banner 'Roster complete: all 38 rooms covered'.
- **Warning** — Soft: workload imbalance ('Max 4 duties vs min 1'), unfilled optional slots — warning rows with explanation and metric.
- **Error** — Infeasible roster (not enough available invigilators): same InfeasibilityReport pattern as S-09 with per-slot shortfalls and suggested actions (collect availability, reduce rooms).
- **Forbidden** — Invigilator sees only own rows (no forbidden page, scoped data); other restricted tabs are not rendered.
- **Offline** — Stale view; generation disabled.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
