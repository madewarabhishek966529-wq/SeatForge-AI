# S-02 Dashboard

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Give each role a task-oriented overview: sessions in progress, blocking issues, next actions; Invigilators see only their own duties.

## Roles allowed
Administrator, Exam Coordinator, Invigilator, Viewer/Auditor.

### Role visibility rules
- Administrator: system health counters (users, rooms, sessions), pending admin tasks.
- Exam Coordinator: session pipeline (import → allocation → roster → publish), blocking warnings.
- Invigilator: ONLY 'My duties' list (date, room, time, exam); no candidate data, no other invigilators.
- Viewer/Auditor: latest published plans (read-only) and recent audit highlights; no action buttons.

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | AppShell with SideNav; 12-col grid: KPI row (4 StatCards), pipeline board (8 cols) + 'Needs attention' panel (4 cols). |
| Tablet (640–1023px) | SideNav collapsed to icon rail; KPI row 2×2; pipeline and attention panel stacked. |
| Mobile (<640px) | Bottom tab bar nav; single column; KPIs as horizontally scrollable chips; attention panel first. |

## Components
- AppShell
- StatCard
- PipelineStepper
- SessionCard
- AttentionList
- DutyList (Invigilator)
- EmptyState
- Banner

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Role-scoped summary, counters, attention items | `getDashboardSummary` · `GET /api/v1/dashboard` |
| Invigilator duties | `listMyDuties` · `GET /api/v1/me/duties` |
| Active sessions list | `listExamSessions` · `GET /api/v1/sessions` |
| Sign out (AppShell user menu, all screens) | `logout` · `POST /api/v1/auth/logout` |

## Actions & interaction
- Open a session (→ S-03/S-08/S-09 by stage).
- 'Resolve' link on an attention item deep-links to the owning screen.
- Invigilator: open a duty detail drawer (read-only).
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Skeleton for each card (not a full-page spinner); counts show `—` with `aria-busy`.
- **Empty** — Coordinator/Admin with no sessions: EmptyState 'No exam sessions yet' + primary 'Create session' (Admin/Coordinator only). Invigilator with no duties: 'No duties assigned yet'. Viewer: 'No published plans yet'.
- **Validation** — Not applicable (no forms); filters (session status) are constrained selects.
- **Success** — Toast after returning from a completed action (e.g., 'Plan v3 published').
- **Warning** — Attention items use warning Badge + icon + text (e.g., '3 candidates unallocated in Session X'); never color alone.
- **Error** — Per-panel error with 'Retry' and requestId; other panels keep working.
- **Forbidden** — Widgets the role cannot see are not rendered (no disabled ghosts). Direct deep-link to forbidden widget route shows S-02 with Banner 'You don't have access to that page'.
- **Offline** — OfflineBanner + last-loaded data marked 'Stale · updated hh:mm'; refresh button disabled.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
