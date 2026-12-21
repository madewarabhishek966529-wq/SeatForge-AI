# S-07 Room Editor / Seat Map

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Edit a room's seat layout: mark blocked, reserved and accessible seats, set labels; preview how it looks to allocators. Implements SEAT_MAP_SPEC.md.

## Roles allowed
Administrator (full), Exam Coordinator (edit seat states, A-14), Viewer/Auditor (read-only view). Invigilator: no access.

### Role visibility rules
- Viewer: 'Edit' toggle absent; seat inspector shows state only.
- Assigned-candidate names never shown in the room editor (it is room-level, not session-level).

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Three panes: left tool palette (Select, Mark blocked/reserved/accessible, Clear), center SeatMap canvas with zoom/pan toolbar and legend, right SeatInspector (seat id, state, flags, notes, row/column bulk actions). |
| Tablet (640–1023px) | Palette collapses to a toolbar above canvas; inspector as bottom sheet that opens on seat select. |
| Mobile (<640px) | Canvas full-width; palette and legend in bottom sheets; tap seat = select, long-press = multi-select mode; pinch zoom + on-screen +/− and 'Fit' buttons. |

## Components
- SeatMap
- SeatCell
- SeatLegend
- SeatToolbar
- SeatInspector
- ZoomControls
- Banner
- ConfirmDialog
- Button (Save / Discard)
- UnsavedChangesGuard

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Seat map | `getSeatMap` · `GET /api/v1/rooms/{roomId}/seat-map` |
| Room meta | `getRoom` · `GET /api/v1/rooms/{roomId}` |
| Save seat map | `updateSeatMap` · `PUT /api/v1/rooms/{roomId}/seat-map` |

## Actions & interaction
- Select seat(s): click, shift-click range, row/column header select, arrow-key navigation (see SEAT_MAP_SPEC).
- Apply state: Blocked / Reserved / Available; toggle Accessible flag.
- Zoom/pan/fit; 'Go to seat' field.
- Save (single atomic update) or Discard.
- Undo/Redo within the editing session (Ctrl+Z / Ctrl+Shift+Z).
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Canvas skeleton grid at last-known dimensions; toolbar disabled until loaded; SR announces 'Loading seat map'.
- **Empty** — New room with no seats: EmptyState 'Generate layout' (rows × columns form) — only layout generation supported (A-15).
- **Validation** — Cannot save with zero usable seats; reserved seats require a reason text (A-16); invalid layout dimensions inline. Capacity recomputed live: 'Usable 52 · Blocked 6 · Reserved 4 · Accessible 3'.
- **Success** — Toast 'Seat map saved (revision n)'; dirty indicator clears.
- **Warning** — Banner when saving would reduce usable seats below candidates assigned in a draft allocation of any session ('Re-run allocation after saving'); published plans unaffected (immutable) and the banner says so.
- **Error** — Save conflict (someone else edited): ConfirmDialog 'Reload latest / Keep mine and review diff' (A-17). Generic failure keeps local edits.
- **Forbidden** — Read-only mode for Viewer; full forbidden page for Invigilator.
- **Offline** — Editing allowed locally but Save disabled; sticky Banner 'Offline — changes are not saved. Reconnect to save.'; UnsavedChangesGuard on navigation.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
