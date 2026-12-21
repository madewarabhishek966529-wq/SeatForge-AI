# S-06 Rooms

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Maintain the room catalog (name, building, capacity, layout summary) and open rooms in the seat-map editor.

## Roles allowed
Administrator (full), Exam Coordinator (view + open editor, may edit seat maps per A-14), Viewer/Auditor (read-only). Invigilator: no access.

### Role visibility rules
- Viewer: no Create/Edit/Delete; Coordinator: no Create/Delete room (Admin only, A-14).

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Toolbar (search, building filter, 'Add room') + grid of RoomCards (3-up) with mini seat-map thumbnail, capacity, usable seats, accessible seats; optional table toggle. |
| Tablet (640–1023px) | 2-up cards; toggle remembers choice. |
| Mobile (<640px) | 1-up cards (thumbnail left, stats right); 'Add room' in header overflow. |

## Components
- PageHeader
- FilterBar
- RoomCard
- ViewToggle (grid/table)
- Drawer (room form)
- FormField
- ConfirmDialog
- StatusPill (Seat map complete / Incomplete)

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Rooms grid/table | `listRooms` · `GET /api/v1/rooms` |
| Room summary | `getRoom` · `GET /api/v1/rooms/{roomId}` |
| Create | `createRoom` · `POST /api/v1/rooms` |
| Edit | `updateRoom` · `PATCH /api/v1/rooms/{roomId}` |

## Actions & interaction
- Create/edit room (name, building, rows × columns baseline or free layout per A-15, notes).
- Open in seat-map editor (→ S-07).
- Deactivate room (ConfirmDialog; rooms referenced by published plans are only deactivated, never deleted).
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Card skeletons with thumbnail placeholders.
- **Empty** — 'No rooms defined' + 'Add room' (Admin); Coordinator/Viewer see 'No rooms yet. Ask an administrator.'
- **Validation** — Name unique, capacity ≥1, rows/cols integer bounds; inline errors; capacity auto-computed from seat map and shown read-only.
- **Success** — Toast 'Room saved'; card shows 'Updated just now'.
- **Warning** — Card warning pill 'Seat map incomplete' or 'No accessible seats' (icon + text).
- **Error** — Save/list failure Banner with requestId and retry.
- **Forbidden** — Invigilator forbidden page; Create/Delete absent for non-Admin.
- **Offline** — Stale list, mutations disabled with reason.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
