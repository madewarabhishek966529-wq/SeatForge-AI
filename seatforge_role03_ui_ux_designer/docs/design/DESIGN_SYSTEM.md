# SeatForge Design System v1.0
Owner: Role 03 (UI/UX Designer) · Tokens: `TOKENS.json` · Components: `COMPONENTS.md`

## 1. Style
Professional academic-operations SaaS. **Clarity over decoration.** Dense but calm: data tables, matrices and seat maps are first-class; no illustrations beyond EmptyState icons; no gradients; motion only to explain change.

Principles
1. **State is never color alone** – every status pairs color with icon + text (or pattern + label for seats).
2. **Hard vs soft is always visible** – hard constraints are "Always enforced" (locked); soft ones are weighted and surfaced as warnings.
3. **No fabricated results** – infeasible → show the report, never a plan.
4. **Immutable means obvious** – published versions are labelled and read-only; change = new version.
5. **Role-scoped by construction** – controls the role cannot use are not rendered.
6. **Only what is supported** – no control implies non-goals (proctoring, grading, payments, AI seating, manual drag reassignment).

## 2. Foundations (summary; values in TOKENS.json)
- **Color**: neutral slate base, one primary blue, semantic success/warning/danger/info each as an fg/bg pair. Light and dark themes; 76 contrast pairs verified by script (text ≥4.5:1, UI boundaries/focus/seat borders ≥3:1).
- **Type**: Inter / system stack (+Noto Sans Devanagari fallback); scale xs 12 → 4xl 36; tabular numerals for counts, times, seat labels. Inputs 16px on mobile.
- **Spacing**: 4px grid. **Radius**: 4/8/12. **Elevation**: 0–3 (borders replace shadows in dark).
- **Breakpoints**: mobile <640, tablet 640–1023, desktop 1024–1439, wide ≥1440. Content max 1280.
- **Icons**: outline, 20px default/16 inline, 1.5px stroke (Lucide set). Icons are decorative (`aria-hidden`) when beside text; icon-only buttons need `aria-label` + Tooltip.
- **Focus**: 2px ring `focus.ring` + 2px `focus.inner` offset ring on every focusable element; never removed.
- **Motion**: 120/200/320ms; honors `prefers-reduced-motion`.

## 3. Layout & navigation
- **AppShell**: desktop SideNav (248px) + TopBar (session context switcher, theme, user menu with Sign out); tablet icon-rail (64px); mobile bottom tab bar (max 5 items, rest under "More").
- **Navigation by role**: Admin – all; Coordinator – S-02,03,04,05,06,07,08,09,10,11,12,13,16; Invigilator – S-02 (My duties), S-10 (own availability), S-11 (My duties view), S-16; Viewer/Auditor – S-02, S-03 (RO), S-12 (RO), S-13 (published), S-15, S-16.
- **Session workspace**: pipeline stepper shown on session screens: Setup → Candidates → Rooms → Allocation → Roster → Publish → Export; each step shows Complete / Needs attention / Locked (with reason).
- Breadcrumbs on desktop only; page title is an `h1` on every screen.

## 4. Global state patterns (every screen inherits; screen files add specifics)
| State | Pattern |
|---|---|
| Loading | Skeletons for content ≥300ms delay; spinner only inside buttons; `aria-busy`. |
| Empty | EmptyState: icon, one-line title, one-sentence cause, ≤1 primary action (only if role permits). |
| Validation | Inline under field + error summary Banner on submit; focus first invalid field; messages say how to fix. |
| Success | Toast (polite live region, 5s, pausable) for reversible/minor; Banner for significant outcomes. |
| Warning | Warning Badge/Banner with icon + text; non-blocking; acknowledgement checkbox where policy requires. |
| Error | Banner with human message + "Copy request ID" (`error.requestId`); field-level errors from `details[]`. |
| Forbidden | In-shell page: lock icon, "You don't have access to <X>", link to S-02. Never blank, never a login redirect for authenticated users. |
| Offline | Sticky OfflineBanner; read-only stale data labelled "Stale · updated hh:mm"; mutating controls disabled with reason; unsaved local edits preserved and flagged. The product is **online-first**; no offline write queue (A-24). |

## 5. Allocation warnings & infeasibility presentation
Used by S-09 (seating) and S-11 (roster). Components: `WarningList`, `WarningItem`, `InfeasibilityReport`, `ConstraintCard`.

### 5.1 Severity model
| Level | Meaning | Icon + label | Blocks Continue? |
|---|---|---|---|
| **Infeasible (hard)** | A hard constraint cannot be met; no plan exists | octagon-x · "Infeasible" | Yes – no plan shown |
| **Validation failed** | Independent validator rejected engine output | shield-x · "Validation failed" | Yes |
| **Warning (soft)** | Soft constraint scored poorly / compromised | triangle-alert · "Warning" | No, needs acknowledgement |
| **Info** | Neutral metric | info · "Info" | No |

### 5.2 Warning item anatomy (soft)
1. Title in plain words ("Same-group candidates share a room").
2. Constraint chip: type (**Soft**), name, weight, achieved vs target ("spread score 0.72 / target ≥0.85").
3. Why: one sentence of cause ("Room B2 has only 20 seats for 24 candidates of group G7").
4. Affected: count + expandable list (roll numbers, rooms) with "Show on seat map" (focuses seats) and "Filter candidate list".
5. Suggested actions (deterministic, rule-based, never AI-generated): e.g. "Add a room", "Lower weight of 'balance occupancy'", "Unblock seats in B2". Each is a link to the screen/section that changes it.
Grouping: by constraint, sorted by severity then affected count; summary header "6 warnings · 41 candidates affected".

### 5.3 Infeasibility report layout
- Banner (danger): **"No valid plan exists under the hard constraints."** + sentence "SeatForge did not create a partial or approximate plan."
- Run facts: allocation id, engine version, input snapshot hash.
- **Violated / unsatisfiable constraints** list; each ConstraintCard has: constraint name + **Hard** chip, plain explanation with numbers ("Eligible usable seats 430 < candidates 462 → 32 short"), minimal conflicting set where the engine provides it (e.g. "Separation rule R-12 + room list {A1,A2} leave 0 seats for 14 candidates"), affected candidates (count + list, exportable via S-13 only after a published version, so here view-only), and **Suggested actions** ranked by smallest change.
- Footer actions: "Edit configuration" (→ S-08), "Review rooms" (→ S-06), "Review candidates" (→ S-05). Continue disabled with reason text.
- Diagnostic data comes from `listAllocationDiagnostics`; if the API gives only codes, UI shows the code and a generic message (A-25 taxonomy owned by Role 06).

### 5.4 Interaction & a11y
Report container `role="region"` + `aria-labelledby`; Banner gets focus on arrival (programmatic, `tabindex=-1`) and is announced via `role="alert"` for infeasible/validation failed, `role="status"` for warnings. Lists are real `<ul>`; expand/collapse buttons use `aria-expanded`.

## 6. Content style
Sentence case; plain verbs ("Run allocation", "Publish version"); numbers with units; dates `DD MMM YYYY`, 24-hour time with timezone shown on session screens (A-26); never expose raw error codes without a human message; avoid jargon like "solver" in user-facing copy.

## 7. Print & export visual rules
See `A11Y_CHECKLIST.md` §Print/PDF. PDFs reuse light-theme tokens, black-on-white, 11pt min, seat states printed with the same icons/patterns as screen.

## 8. Versioning
Tokens, component names, screen specs and seat-state encoding are versioned together (v1.0). Renames/removals = major bump listed in HANDOFF; additions = minor.
