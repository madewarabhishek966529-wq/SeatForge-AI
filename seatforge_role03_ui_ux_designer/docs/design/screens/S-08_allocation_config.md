# S-08 Allocation Config

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Configure a session's allocation run: eligible rooms, hard separation rules, soft-constraint weights, then trigger a deterministic run.

## Roles allowed
Administrator, Exam Coordinator. Others: no access.

### Role visibility rules
- Viewer/Invigilator: nav hidden; forbidden state.
- Hard constraints are displayed as locked, non-editable rows labelled 'Always enforced' (never a toggle).

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Two columns: left form sections (Rooms · Separation rules · Soft preferences), right sticky 'Run summary' panel (candidates, usable seats, engine version, config hash) with 'Run allocation'. |
| Tablet (640–1023px) | Single column; run summary becomes sticky bottom bar. |
| Mobile (<640px) | Accordion sections; sticky bottom 'Run allocation' bar with summary line. |

## Components
- Accordion
- RoomPicker (checklist with capacity)
- ConstraintCard (hard, locked)
- SeparationRuleEditor
- WeightSlider (with numeric field)
- RunSummaryPanel
- Button
- Banner
- ConfirmDialog

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Config | `getAllocationConfig` · `GET /api/v1/sessions/{sessionId}/allocation-config` |
| Save config | `updateAllocationConfig` · `PUT /api/v1/sessions/{sessionId}/allocation-config` |
| Separation rules | `listSeparationRules` · `GET /api/v1/sessions/{sessionId}/separation-rules` |
| Add rule | `createSeparationRule` · `POST /api/v1/sessions/{sessionId}/separation-rules` |
| Remove rule | `deleteSeparationRule` · `DELETE /api/v1/sessions/{sessionId}/separation-rules/{ruleId}` |
| Rooms | `listRooms` · `GET /api/v1/rooms` |
| Run | `runAllocation` · `POST /api/v1/sessions/{sessionId}/allocations` |

## Actions & interaction
- Select eligible rooms for the session.
- Add/remove separation rules (e.g., 'candidates of group X not in same room') using only rule types supported by the engine (A-18).
- Set soft weights: spread group/subject, balance occupancy, minimize unused capacity, prefer accessible seats, balance invigilators.
- Run allocation (disabled until config valid); shows engine version and config hash used.
- Reset to defaults.
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Form skeleton; run summary shows `—`.
- **Empty** — No rooms selected: inline hint 'Select at least one room' and Run disabled with reason; no separation rules: 'No separation rules (optional)'.
- **Validation** — Weights 0–100 integers; at least one room; rule conflicts (same pair both together and apart) flagged inline. Pre-flight check shows 'Seats available 480 ≥ candidates 462' (capacity pre-check) before run.
- **Success** — After run: navigate to S-09 with toast 'Allocation #n complete'; summary stores engine version for reproducibility.
- **Warning** — Pre-flight warning when capacity margin < 5% or accessible-seat need > accessible seats (links to rooms); does not block run.
- **Error** — Run failure Banner with requestId; run in progress locks the form ('Run in progress… started hh:mm') to avoid divergent configs.
- **Forbidden** — Forbidden page for Viewer/Invigilator; locked read-only Banner if session has a published plan (changes create a new draft, A-12).
- **Offline** — Form readable; Save and Run disabled with reason.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
