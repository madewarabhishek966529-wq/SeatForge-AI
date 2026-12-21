# Accessibility Checklist v1.0 — WCAG 2.2 Level AA
Use as a PR/release gate. ☐ = verify per screen S-01…S-16. "Evidence" column is to be filled by QA (Role 08); design status shows what the *specification* provides.

## 1. Perceivable

| ☐ | Criterion | Requirement in SeatForge | Spec reference |
|---|---|---|---|
| ☐ | 1.1.1 Non-text content | Icons beside text are `aria-hidden`; icon-only buttons have `aria-label`; thumbnails/charts have text equivalents (counts, tables) | COMPONENTS.md |
| ☐ | 1.3.1 Info & relationships | Real headings (one `h1`), landmarks (`header`, `nav`, `main`), `<table>` for tabular data, label/field association | screens |
| ☐ | 1.3.2 Meaningful sequence | DOM order = visual order; no CSS-only reordering that breaks reading | – |
| ☐ | 1.3.4 Orientation | Works in portrait and landscape | – |
| ☐ | 1.3.5 Identify input purpose | `autocomplete` on email, current/new password, name | S-01, S-14, S-16 |
| ☐ | 1.4.1 Use of color | Every status = color + icon + text; seats = border style + pattern + icon + label | SEAT_MAP_SPEC §1 |
| ☐ | 1.4.3 Contrast (min) | Text ≥4.5:1 (large ≥3:1) in light & dark | TOKENS.json contrastPairs (76 pairs, all pass) |
| ☐ | 1.4.4 Resize text | 200% text without loss; layouts use rem | – |
| ☐ | 1.4.10 Reflow | No 2-D scrolling at 320 CSS px except data tables/seat canvas inside their own scroll container | SEAT_MAP_SPEC §4 |
| ☐ | 1.4.11 Non-text contrast | Input borders, focus ring, seat borders, chart marks ≥3:1 | contrastPairs |
| ☐ | 1.4.12 Text spacing | Tolerates 1.5 line-height, 0.12em letter-spacing, no clipping | – |
| ☐ | 1.4.13 Hover/focus content | Tooltips dismissible (Esc), hoverable, persistent; never sole info source | COMPONENTS Tooltip |

## 2. Operable

| ☐ | Criterion | Requirement in SeatForge | Spec reference |
|---|---|---|---|
| ☐ | 2.1.1 Keyboard | Everything operable by keyboard incl. seat map, matrix, drawers, dropzone | SEAT_MAP_SPEC §6 |
| ☐ | 2.1.2 No keyboard trap | Modals/drawers trap focus but Esc exits | – |
| ☐ | 2.1.4 Character key shortcuts | Single-key seat shortcuts only when grid focused | SEAT_MAP_SPEC §6 |
| ☐ | 2.2.1 Timing adjustable | Session timeout warning ≥60s before with extend option (A-28); toasts pausable | – |
| ☐ | 2.2.2 Pause/stop/hide | No auto-moving content; progress indicators are determinate or static text | – |
| ☐ | 2.3.1 Three flashes | None | – |
| ☐ | 2.4.1 Bypass blocks | Skip-link to main | AppShell |
| ☐ | 2.4.2 Page titled | `S-XX Name – SeatForge`; updates on route change | – |
| ☐ | 2.4.3 Focus order | Logical; after dialogs/drawers focus returns to trigger | – |
| ☐ | 2.4.6 Headings & labels | Descriptive | – |
| ☐ | 2.4.7 Focus visible | 2px ring + inner ring on all focusables | TOKENS focus |
| ☐ | **2.4.11 Focus not obscured (min)** | Sticky headers/bars never fully cover focused element (scroll-padding = sticky height) | SEAT_MAP_SPEC §6 |
| ☐ | 2.5.1 Pointer gestures | Pinch/drag have button/keyboard alternatives | SEAT_MAP_SPEC §4 |
| ☐ | **2.5.7 Dragging movements** | No drag-only function: pan, range select, file upload (button + dropzone) all have non-drag path | SEAT_MAP_SPEC §4–5 |
| ☐ | 2.5.3 Label in name | Visible button text is contained in accessible name | – |
| ☐ | **2.5.8 Target size (min)** | ≥24×24 CSS px (design uses 32 pointer / 44 touch) | TOKENS size |

## 3. Understandable

| ☐ | Criterion | Requirement in SeatForge | Spec reference |
|---|---|---|---|
| ☐ | 3.1.1 Language of page | `lang` set; content in other scripts tagged | A-23 |
| ☐ | 3.2.1/3.2.2 On focus / input | No context change on focus or on selection alone | – |
| ☐ | **3.2.6 Consistent help** | Help link in same location (TopBar user menu / footer) on every screen | AppShell |
| ☐ | 3.3.1 Error identification | Text error per field + summary; icon not alone | DESIGN_SYSTEM §4 |
| ☐ | 3.3.2 Labels or instructions | Visible labels (no placeholder-only), format hints, required marked in text | – |
| ☐ | 3.3.3 Error suggestion | Messages say how to fix | – |
| ☐ | 3.3.4 Error prevention | Publish, archive, role change, delete-rule use ConfirmDialog; import has review step; actions reversible or confirmed | S-04, S-12, S-14 |
| ☐ | **3.3.7 Redundant entry** | Import mapping, filters and form drafts preserved across steps; do not re-ask known data | S-04 |
| ☐ | **3.3.8 Accessible authentication (min)** | No cognitive test/CAPTCHA puzzle; paste and password managers allowed; show-password toggle | S-01 |

## 4. Robust

| ☐ | Criterion | Requirement in SeatForge | Spec reference |
|---|---|---|---|
| ☐ | 4.1.2 Name, role, value | Custom widgets follow ARIA APG (grid, tabs, dialog, combobox, menu) | COMPONENTS |
| ☐ | 4.1.3 Status messages | Toasts, counts, progress, validator results through live regions (`status`/`alert`) | DESIGN_SYSTEM §4–5 |

## 5. Motion, theme, preferences
- Honor `prefers-reduced-motion` (all durations 0), `prefers-color-scheme`, `forced-colors` (borders map to system colors; patterns/icons retained), `prefers-contrast: more` (use `border.strong` everywhere).
- No parallax/auto-play; skeleton shimmer disabled under reduced motion.

## 6. Print styles / PDF output (exports owned by Role 05; this is the visual contract)
- Light theme tokens only; black text on white; ≥11pt body, ≥9pt table text; no background dependence (status uses icon + text; seats use border/pattern/icon).
- Header on every page: session name, plan **version number**, published timestamp, page "n of N"; footer: generated-by, checksum short code.
- Tables: repeat header row each page; avoid row splitting; right-align numbers; zebra optional (not meaning-bearing).
- Seating chart: one room per page where possible; legend on every page; row/column headers repeated.
- Tagged PDF: document title, language, headings, table headers, reading order = visual order; alt text for charts; bookmarks per room (target PDF/UA where feasible, A-29).
- Web print (`@media print`) for on-screen pages: hide nav/toolbars, expand collapsed content, show URLs for links, avoid breaking seat rows.

## 7. Test plan hooks (for Role 08)
Automated: axe-core on each screen + states; Lighthouse a11y ≥95. Manual: keyboard-only pass of S-01→S-13 flow; NVDA+Firefox and VoiceOver+Safari on S-07, S-09; 200%/400% zoom; forced-colors; reduced motion; touch target audit on mobile. **Status of this document:** specification only — no manual or automated testing has been performed.
