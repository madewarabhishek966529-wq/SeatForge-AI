---
role: 03_ui_ux_designer
handoff_version: 1
status: COMPLETE
mode: A
inputs_used: []
inputs_missing: [docs/product/USER_STORIES.md, docs/architecture/openapi.yaml]
contracts_owned:
  - {name: Design tokens, version: 1.0, path: docs/design/TOKENS.json}
  - {name: Component inventory, version: 1.0, path: docs/design/COMPONENTS.md}
  - {name: Screen specs S-01..S-16, version: 1.0, path: docs/design/screens/}
  - {name: Seat-map state encoding, version: 1.0, path: docs/design/SEAT_MAP_SPEC.md}
contracts_consumed:
  - {name: User stories, version: ASSUMED, path: docs/product/USER_STORIES.md}
  - {name: OpenAPI contract, version: ASSUMED, path: docs/architecture/openapi.yaml}
---
# Handoff - UI/UX Designer
## Summary (5 lines max)
Complete design pack for SeatForge: design system, tokens (light+dark), component inventory, 16 screen specs with all 8 states and 3 breakpoints, seat-map spec, WCAG 2.2 AA checklist and dev handoff.
Both preferred inputs were missing, so flows come from the role file and API operations are ASSUMED (A-02).
Seat states are distinguishable by border style, pattern, icon and text; no color-only meaning.
Allocation warning and infeasibility presentation is specified in DESIGN_SYSTEM.md section 5.
No code written; no usability or assistive-technology testing performed.
## Files created / changed
- docs/design/DESIGN_SYSTEM.md
- docs/design/TOKENS.json
- docs/design/COMPONENTS.md
- docs/design/screens/S-01_login.md ... S-16_settings.md (16 files)
- docs/design/SEAT_MAP_SPEC.md
- docs/design/A11Y_CHECKLIST.md
- docs/design/HANDOFF_TO_DEV.md
- handoff/03_ui_ux_designer/HANDOFF.md
## Decisions (D-##: decision - reason)
- D-101: Seat "accessible" is a flag combinable with any base state, "selected" is transient and "conflict" is an overlay - a seat can be accessible and assigned at once; keeps the enum small.
- D-102: No manual seat drag/reassign UI; the preview is read-only and changes happen by re-running - non-deterministic edits conflict with the determinism and non-goal rules.
- D-103: Product is online-first; offline shows stale read-only data and disables writes - no offline write queue (conflicts with immutable versioning).
- D-104: Hard constraints are shown as locked "Always enforced" rows, never toggles - hard rules must not be silently relaxed.
- D-105: Controls a role cannot use are not rendered; controls blocked by state are disabled with a visible reason.
- D-106: Every seat map has a "View as table" alternative - screen-reader and low-vision access for large rooms.
- D-107: Suggested actions in warnings are rule-based, never AI-generated - non-goal on AI-generated seating.
## Assumptions (A-##: what was assumed because an input was missing - who must confirm)
- A-01: Flows derived from section 1 of the role file because USER_STORIES.md was missing - Role 01 (PM).
- A-02: All operationIds, methods and paths in screens and HANDOFF_TO_DEV.md (e.g. `runAllocation POST /api/v1/sessions/{sessionId}/allocations`) are proposals - Role 02 (Architect) to confirm or rename.
- A-07: Password reset / invite mechanism unknown; S-01 and S-14 show it only if confirmed - Role 01/02.
- A-08: Password-expiry info and sign-out-other-sessions behavior only shown if API provides it - Role 02/05.
- A-09: Coordinators manage only sessions they are assigned to - Role 01.
- A-10: Maximum import file size / row count unknown - Role 02/05.
- A-11: Partial import (valid rows only) and duplicate policy options limited to what API supports - Role 02/05.
- A-12: Sessions with a published plan lock inputs; edits create a new draft version - Role 01/02.
- A-13: Viewer/Auditor sees candidate data only as included in published plans - Role 01.
- A-14: Admin creates/deletes rooms; Coordinator may edit seat states - Role 01.
- A-15: Rooms use a rows x columns baseline layout; free-form layouts not designed - Role 01/04.
- A-16: Reserved seats carry a reason text - Role 04/05.
- A-17: Seat-map saves use optimistic concurrency with a conflict response - Role 02/04.
- A-18: Separation-rule types are those the engine supports - Role 06.
- A-19: Export types available to Viewer governed by policy - Role 01.
- A-20: Audit payloads masked; API may cap date range - Role 05/09.
- A-21: Institution/policy settings exist as simple defaults in P0 - Role 01.
- A-22: Long-running operations expose Queued/Running/Succeeded/Failed/Infeasible status - Role 02/05.
- A-23: English-only P0; layouts tolerate 30% text expansion - Role 01.
- A-24: No offline write support - Role 01/02.
- A-25: Infeasibility and warning diagnostics taxonomy (constraint id, explanation, affected ids, suggested actions) provided by the engine - Role 06.
- A-26: Session timezone is displayed on session screens - Role 01.
- A-27: Seat data field names in SEAT_MAP_SPEC section 10 - Role 02/05.
- A-28: Session timeout warning with extend option is possible - Role 05/09.
- A-29: PDF/UA tagging targeted where feasible - Role 05.
## Requirements covered (R-### list) and NOT covered (with reason)
- Covered: no R-### IDs available (USER_STORIES.md missing). Capabilities covered by section 1 of the role file: auth/RBAC/users (S-01, S-14), sessions+subjects (S-03), candidate import (S-04, S-05), rooms + seat map (S-06, S-07), allocation config/preview/diagnostics (S-08, S-09), invigilator availability + roster (S-10, S-11), publish versioning (S-12), exports (S-13), audit (S-15), settings (S-16).
- NOT covered: P1 items (constraint profiles, bulk edits/analytics, email notifications, multi-tenant, export branding) - out of P0 scope; R-### traceability - inputs missing.
## Verification performed (commands run, results; "not run" if not run - never claim untested things work)
- Python contrast script over 76 token pairs (both themes, text 4.5:1, non-text 3:1): all pass.
- Python generator check: 16 screens, each with all 8 states in order; every referenced operationId exists in the assumed catalogue and every catalogue operation is mapped to a screen.
- Not run: usability testing, screen-reader/keyboard testing, rendering of any UI, validation against a real OpenAPI file.
## Open questions
See HANDOFF_TO_DEV.md section 4 (8 items): Coordinator seat-map edit rights, manual seat override, Viewer candidate visibility, password reset/invite, import limits, partial import, invigilator duty slip download, languages.
## Requests to other roles (role | request | blocking yes/no)
- 02 Architect | Confirm or rename the operationIds and paths in HANDOFF_TO_DEV.md section 2; define long-running operation status shape (A-22) | no
- 01 PM | Confirm A-09, A-12, A-13, A-14, A-19, A-21 and the open UX questions | no
- 06 Allocation | Provide diagnostics taxonomy for warnings/infeasibility (A-25) so S-09/S-11 render real data | no
- 04 Database / 05 Backend | Confirm seat and reserved-reason fields (A-16, A-27) and seat-map revision/concurrency (A-17) | no
- 07 Frontend | Implement against tokens, components, screen specs and the seat-map keyboard model as written | no
## Risks (RISK-##: description | severity | mitigation)
- RISK-01: API shape differs from assumed operations, causing rework | medium | Architect confirms A-02 before Role 07 starts; mapping table is the only place to update.
- RISK-02: Seat map performance on 400+ seat rooms | medium | Virtualization and table alternative specified; Role 07 to benchmark.
- RISK-03: Accessibility claims untested | medium | Role 08 runs checklist; no pass claimed here.
- RISK-04: Engine diagnostics lack detail needed for the infeasibility report | medium | Fallback to code + generic message; Role 06 to supply taxonomy.
## Known limitations
Specification only; no visual mockups or prototypes; screen-reader label wording not tested; Hindi/Marathi not designed; free-form (non-grid) room layouts not designed.
## Next dependency (who should go next and what they need from this role)
Role 07 Frontend (tokens, COMPONENTS.md, screens, HANDOFF_TO_DEV.md) once Role 02's OpenAPI is confirmed; Role 08 QA uses A11Y_CHECKLIST.md. After all roles: `00_INTEGRATOR_MASTER.md`.
