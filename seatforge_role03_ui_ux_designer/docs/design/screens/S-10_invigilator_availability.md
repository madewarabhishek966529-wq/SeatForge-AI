# S-10 Invigilator Availability

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Collect and review invigilator availability per session slot so the roster can be generated without conflicts.

## Roles allowed
Administrator and Exam Coordinator (view/edit all); Invigilator (view/edit own availability only). Viewer/Auditor: read-only matrix.

### Role visibility rules
- Invigilator: sees only their own row; no names or availability of colleagues.
- Viewer: read-only matrix, no edit controls.

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Matrix: rows = invigilators, columns = exam slots (date/time), cells = Available / Unavailable / Not set with icon+text; toolbar with filters and 'Generate roster' (Admin/Coordinator). |
| Tablet (640–1023px) | Matrix scrolls horizontally with sticky first column; slot header shows date over time. |
| Mobile (<640px) | Per-invigilator accordion (Coordinator) or a single list of slots with toggles (Invigilator): each slot is a row with a 3-option segmented control. |

## Components
- AvailabilityMatrix
- AvailabilityCell
- SegmentedControl
- FilterBar
- Banner
- Button
- Legend

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Availability matrix | `listInvigilatorAvailability` · `GET /api/v1/sessions/{sessionId}/invigilator-availability` |
| Save availability | `setInvigilatorAvailability` · `PUT /api/v1/sessions/{sessionId}/invigilator-availability/{userId}` |
| Session slots | `getExamSession` · `GET /api/v1/sessions/{sessionId}` |

## Actions & interaction
- Set Available/Unavailable per slot (keyboard: arrow keys move, Space cycles).
- Bulk 'Mark all unavailable on date' (Coordinator).
- Save per invigilator (explicit Save; unsaved indicator).
- Continue to roster generation (→ S-11).
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Matrix skeleton with column headers loaded first.
- **Empty** — No invigilators: 'No invigilators in the system' + link to S-14 (Admin). Invigilator with no slots: 'No exam slots to respond to yet'.
- **Validation** — Overlapping slots are marked with an info note 'These slots overlap'; the user may mark both, and conflict resolution is left to the roster engine.
- **Success** — Toast 'Availability saved'; cell state announced.
- **Warning** — Coordinator sees coverage warning per slot: 'Needs 12 invigilators, 9 available' (icon + text).
- **Error** — Save failure keeps edits and marks failed rows with error icon + 'Retry'.
- **Forbidden** — Invigilator attempting another user's row gets forbidden Banner; Viewer sees no edit controls.
- **Offline** — Edits kept locally with 'Not saved' indicator; Save disabled until online.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
