# Seat Map Specification v1.0
Contract: seat-state encoding (`TOKENS.json → seatEncoding`). Used by S-07 (edit mode), S-09 (assign mode, read-only), S-12 (view mode).

## 1. Seat states
Base state is exactly one of Available, Assigned, Blocked, Reserved. **Selected** is transient UI state. **Conflict** is a diagnostic overlay. **Accessible** is a flag that combines with any base state (a seat is both "Accessible" and, e.g., "Assigned").

| State | Code | Border / shape | Fill pattern | Icon (center/corner) | Text label (legend, tooltip, SR) |
|---|---|---|---|---|---|
| Available | AV | solid 2px | none (empty) | none | "Available" |
| Selected | SEL | solid 4px + top-left notch | tint | check ✓ (top-left) | "Selected" |
| Assigned | AS | solid 2px | solid tint | person (center) + candidate roll no. in assign mode, seat no. otherwise | "Assigned" |
| Blocked | BL | solid 2px | diagonal hatch (45°) | x-circle (center) | "Blocked" |
| Reserved | RS | **dashed** 2px | dotted fill | lock (center) | "Reserved" |
| Conflict | CF | **double** 4px | none | alert-triangle (top-right) | "Conflict" |
| Accessible (flag) | ACC | unchanged | none | wheelchair badge (bottom-right, 14px, filled teal chip with glyph) | "Accessible" |

Distinguishability without color: border *style* (solid/dashed/double/thick), *pattern* (hatch/dots/solid), *icon* and *text* all differ; any two states differ in ≥2 non-color channels. All colors have ≥3:1 border and ≥4.5:1 label contrast in both themes (verified in `TOKENS.json → contrastPairs`). Windows High Contrast / forced-colors: borders use `CanvasText`, patterns and icons still render.

Priority when several apply (visual): Conflict > Selected > base state; Accessible badge always drawn.

## 2. Anatomy & sizes
- Cell: default 36px, compact 28px (zoom ≤75%), touch 44px (coarse pointer). Gap 4px. Minimum hit target 24px (WCAG 2.5.8); touch 44px.
- Seat label inside cell: seat number (e.g., `C7`), tabular numerals, 12px; in assign mode a second line shows roll number truncated with full value in tooltip/inspector.
- Row letters (A, B, C…) and column numbers (1, 2, 3…) as sticky headers; also act as "select whole row/column" buttons in edit mode.
- Front-of-room marker: "Front / Board" bar at top (text + icon) so orientation is explicit; aisles shown as labelled gaps ("Aisle").
- Room title, usable/total counts and legend always above canvas: `Usable 52 · Blocked 6 · Reserved 4 · Accessible 3 · Assigned 48`.

## 3. Legend
SeatLegend lists all 7 entries with the real cell rendering + text. Desktop: always visible beside/under canvas. Tablet: collapsible panel (default open). Mobile: "Legend" button opens bottom sheet; legend button has visible label. Legend entries are not interactive except filter toggles in S-09 ("Highlight: Accessible / Conflict").

## 4. Zoom, pan and large rooms (40+ seats, up to ~600)
- Initial view: **Fit to width**. Zoom range 50%–200%, steps 25%. Controls: `+`, `−`, `Fit`, `100%`.
- Keyboard: `+`/`=` zoom in, `-` zoom out, `0` fit, with focus on canvas. Browser zoom to 400% must reflow (canvas scrolls inside its container; page does not scroll sideways) – WCAG 1.4.10.
- Pan: scroll/trackpad, drag with Space held or middle-button, two-finger drag on touch; **non-drag alternative** (WCAG 2.5.7): arrow-key focus movement auto-scrolls focused seat into view; "Go to seat" field (e.g., `C7`) jumps and focuses; on-screen pan buttons in toolbar on touch.
- Pinch-zoom on touch mapped to the same zoom steps; double-tap = Fit/100% toggle.
- Zoom-dependent detail: <75% show only icon + short code; ≥100% show seat number and roll number; selection and states never rely on detail dropped at low zoom (icons stay).
- Rooms >400 seats: virtualize rendering; keep selection/focus stable while scrolling.
- Mini-map (desktop ≥150% zoom only) is optional enhancement; not required for operability.
- Reduced motion: zoom/pan jump without animation.

## 5. Interaction model
Modes: **edit** (S-07), **assign** (S-09 read-only; selecting inspects), **view** (S-12).

Selection
- Click/tap seat: select (single). Ctrl/Cmd-click: toggle in multi-select. Shift-click: range (rectangle between anchor and target). Row/column header click: select entire row/column. `Ctrl+A`: select all.
- Mobile: tap selects; "Multi-select" toggle in toolbar (long-press also toggles).
- Selection count announced: "5 seats selected".
Editing (edit mode only): choose tool in SeatToolbar (Select, Block, Reserve, Accessible toggle, Clear → Available) then apply to selection via "Apply" or press hotkeys `B` block, `R` reserve (prompts reason), `A` toggle accessible, `Delete`/`Backspace` clear to available. Undo/Redo `Ctrl+Z` / `Ctrl+Shift+Z`. Changes are staged locally until **Save** (single `updateSeatMap`). Assigned seats cannot exist in edit mode (room-level).
Assign/view modes: no mutation; selecting a seat opens SeatInspector (seat, state, flags, assigned candidate roll no./name if role permits, constraint warnings touching the seat).

Conflict overlay: appears in S-09 on seats involved in violated soft/hard checks (e.g., same-group adjacency); clicking a warning highlights its seats and moves focus to the first one.

## 6. Keyboard model
The SeatMap is one composite widget: a single tab stop (roving tabindex) using `role="grid"` → `row` → `gridcell`.
| Key | Action |
|---|---|
| Tab / Shift+Tab | Enter / leave the grid (next/prev control); toolbar and inspector are separate tab stops in visual order |
| ← → ↑ ↓ | Move focus one seat (skips visual-only aisles; moves to next populated cell) |
| Home / End | First / last seat in row |
| Ctrl+Home / Ctrl+End | First / last seat in map |
| PageUp / PageDown | Move by 5 rows (or a viewport page) |
| Enter or Space | Select focused seat (toggle in multi-select); Enter on already-selected seat opens SeatInspector |
| Shift+Arrows | Extend selection rectangle |
| Ctrl+A | Select all seats (edit mode) |
| Esc | Clear selection first; if none, close inspector/popover and return focus to the grid or trigger |
| B / R / A / Delete | Edit-mode shortcuts above (disabled in view/assign) |
| + / − / 0 | Zoom in / out / fit |
| ? | Open KeyboardHelp |
Focus indicator: 2px ring + 2px inner ring, always visible and not clipped by cell neighbors (z-index above siblings); scrolled into view with ≥24px margin so sticky headers do not obscure it (WCAG 2.4.11).
Shortcuts that are single characters apply only while focus is inside the grid (WCAG 2.1.4).

## 7. Screen-reader semantics
- Grid: `role="grid"` `aria-label="Seat map, Room B2, 8 rows by 10 columns"`, `aria-rowcount`, `aria-colcount`; rows labelled by letter.
- Cell accessible name = **state text first**, then position, then flags, then assignment (if permitted):
  - `"C7, row C, seat 7, Available"`
  - `"C8, row C, seat 8, Assigned, accessible seat, candidate 2026-0142"` (assign mode, role permitting)
  - `"C9, row C, seat 9, Blocked"`
  - `"D1, row D, seat 1, Reserved, reason: faculty desk"`
  - `"D2, row D, seat 2, Conflict, 2 warnings, same-group adjacency"`
  - Selected appends `", selected"` and uses `aria-selected="true"`.
- Icons `aria-hidden`; patterns have no semantic meaning to SR.
- Live region (polite): selection count, mode/tool change ("Tool: Block"), apply results ("4 seats blocked. Usable seats now 48"), zoom level, "Seat map saved, revision 5".
- Legend is a real list; counts summary is text above the grid and linked via `aria-describedby`.
- **Table alternative**: every SeatMap has a "View as table" toggle (DataTable: seat, state, accessible, candidate) so SR/low-vision users can bypass the grid; it is the default when `prefers-reduced-data`/forced by user setting.

## 8. Responsive behavior
| Breakpoint | Behavior |
|---|---|
| Desktop | Palette left, canvas center, inspector right, legend under canvas |
| Tablet | Toolbar above canvas, inspector as bottom sheet on select, legend collapsible |
| Mobile | Full-width canvas; toolbar sticky top; inspector/legend as bottom sheets; 44px cells; table view one tap away |

## 9. Print
Seat charts print with same icons/patterns in grayscale-safe form (no reliance on fill), legend included, room title, version, page numbers; large rooms paginate by row blocks with repeated column headers. See `A11Y_CHECKLIST.md`.

## 10. Data contract (UI side)
```
SeatView { id: "C7", row: "C", col: 7, base: "available"|"assigned"|"blocked"|"reserved",
           accessible: boolean, reservedReason?: string, assignment?: {candidateId, rollNo, name?},
           diagnostics?: [{code, severity, message}] }
```
Selected and Conflict are derived in the UI (selection store; diagnostics present). Field names are ASSUMED (A-27) until the OpenAPI contract is supplied.
