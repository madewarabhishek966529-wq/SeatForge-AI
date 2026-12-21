# S-15 Audit Log

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Read-only, filterable record of who did what and when (imports, runs, publishes, exports, user/role changes).

## Roles allowed
Administrator (full), Viewer/Auditor (read-only). Exam Coordinator and Invigilator: no access.

### Role visibility rules
- No edit/delete controls exist for anyone.
- Sensitive payload values are masked (e.g., candidate personal data) — only IDs and counts are shown (A-20).

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | FilterBar (date range, actor, action type, entity) + DataTable (time, actor, action, entity, result) with row expander for details JSON-like key/value list. |
| Tablet (640–1023px) | Fewer columns, expander retained. |
| Mobile (<640px) | Event cards in a feed; filters in bottom sheet. |

## Components
- FilterBar
- DataTable
- KeyValueList
- Badge (result)
- Pagination
- Button (Copy event id)

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Events | `listAuditEvents` · `GET /api/v1/audit-events` |

## Actions & interaction
- Filter, search, paginate.
- Expand event details.
- Copy event/request id for support.
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Skeleton rows.
- **Empty** — 'No events match these filters'; global empty is unlikely but states 'No events recorded yet'.
- **Validation** — Date range end ≥ start; max range stated if API limits it (A-20).
- **Success** — Not applicable (read-only); copy action gives toast 'Event ID copied'.
- **Warning** — Banner when results are truncated by server limit: 'Showing first N events. Narrow the filters.'
- **Error** — Retry panel with requestId.
- **Forbidden** — Forbidden page for Coordinator/Invigilator.
- **Offline** — Stale list; filters apply to loaded page only and say so.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
