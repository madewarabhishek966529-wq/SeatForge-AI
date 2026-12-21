---
role: 01_product_manager
handoff_version: 1
status: COMPLETE
mode: A
inputs_used: [ROLE_01_PRODUCT_MANAGER.md]
inputs_missing: [stakeholder policy answers, existing repo/docs]
contracts_owned:
  - {name: Requirement IDs and priorities, version: 1.0, path: docs/product/PRD.md}
  - {name: Story and acceptance-criteria IDs, version: 1.0, path: docs/product/USER_STORIES.md}
  - {name: Policy defaults, version: 1.0, path: docs/product/OPEN_POLICY_QUESTIONS.md}
contracts_consumed:
  - {name: Embedded project brief and shared conventions, version: pack v1.0, path: ASSUMED (ROLE_01_PRODUCT_MANAGER.md section 1-2)}
---
# Handoff - Product Manager / Requirements Owner

## Summary (5 lines max)
- 57 requirements: 45 P0, 8 P1, 4 non-goals, each P0 with a measurable criterion.
- 29 user stories and 134 acceptance criteria covering all 10 workflows and the required edge cases.
- 19 open policy questions, each with a PROPOSED-DEFAULT and an approver.
- 6 milestones with exit criteria mapped to P0; 12 risks; 10 decisions; glossary; traceability seed.
- Nothing is implemented or tested; all policy values are proposals.

## Files created / changed
docs/product/PRD.md, USER_STORIES.md, ACCEPTANCE_CRITERIA.md, MVP_SCOPE_AND_MILESTONES.md, OPEN_POLICY_QUESTIONS.md, RISK_REGISTER.md, DECISION_LOG.md, GLOSSARY.md, TRACEABILITY_MATRIX.md; handoff/01_product_manager/HANDOFF.md

## Decisions (D-##: decision - reason)
D-001..D-010 are in docs/product/DECISION_LOG.md. Key: D-003 one subject per candidate per session; D-005 hard constraints never relaxed; D-008 Administrator cannot publish.

## Assumptions (A-##: what was assumed because an input was missing - who must confirm)
- A-01: No stakeholder policy answers or calendar constraints; all policies are PROPOSED-DEFAULT, no dates set - Project owner.
- A-02: No existing repo; started from the embedded brief - Project owner.
- A-03: Duplicate candidate_id in a file flags all occurrences and imports none - Exam Controller.
- A-04: Import columns candidate_id, full_name, subject_code required; group, accessibility_needs, email optional - Project owner.
- A-05: P0 is single-tenant; multi-tenant is P1 - Project owner.
- A-06: Local email+password authentication in P0 - Project owner / Role 09.
- A-07: Permission matrix in PRD section 6 (Administrator/Coordinator split) - Project owner.
- A-08: Sizing 20,000 candidates / 500 rooms per session and the performance numbers in R-022/R-041 - Project owner.
- A-09: UTC storage with one institution time zone - Project owner.

## Requirements covered (R-### list) and NOT covered (with reason)
Covered (P0, with stories and criteria): R-001, R-002, R-003, R-004, R-005, R-006, R-007, R-008, R-009, R-010, R-011, R-012, R-013, R-014, R-015, R-016, R-017, R-018, R-019, R-020, R-021, R-022, R-023, R-024, R-025, R-026, R-027, R-028, R-029, R-030, R-031, R-032, R-033, R-034, R-035, R-036, R-037, R-038, R-039, R-040, R-041, R-042, R-043, R-044, R-045.
Not covered by stories: R-046, R-047, R-048, R-049, R-050, R-051, R-052, R-053 (P1, criteria TBD at P1 planning, D-007); R-054, R-055, R-056, R-057 (non-goals).

## Verification performed (commands run, results; "not run" if not run)
- Generator consistency checks (python3 gen.py): unique R/US IDs, every P0 requirement mapped to at least one story, every story has at least one criterion, every workflow has a story, no unknown R references - passed.
- Product behaviour: not run (documentation only; nothing implemented).

## Open questions
OPQ-01..OPQ-19 in docs/product/OPEN_POLICY_QUESTIONS.md. Most blocking for design: OPQ-01, OPQ-03, OPQ-05, OPQ-14, OPQ-18.

## Requests to other roles (role | request | blocking yes/no)
- 02 Architect | Define API for each AC using error codes named in the criteria (for example AUTH_ACCOUNT_LOCKED, STALE_SNAPSHOT, PUBLISH_FAILED); confirm or propose alternative codes through an ADR | no
- 04 Database | Enforce immutability of published rows and append-only audit at DB level (R-027, R-034) | yes
- 06 Allocation | Document tie-breaking and canonical ordering so R-017 and D-010 hold | yes
- 09 Security | Confirm OPQ-10 and the XLSX hardening list in US-028 | no
- 08 QA | Map each AC to T-### IDs in the traceability matrix | no

## Risks (RISK-##: description | severity | mitigation)
See docs/product/RISK_REGISTER.md. Top: RISK-01 late policy answers | High | defaults in settings; RISK-02 non-determinism | High | hash test; RISK-03 performance | High | early benchmark.

## Known limitations
Policy values are unapproved proposals. P1 requirements have no criteria. No milestone dates. Error codes named in criteria are proposals owned by Role 02 once the API contract exists.

## Next dependency (who should go next and what they need from this role)
Role 02 (Architect) next: needs PRD.md, ACCEPTANCE_CRITERIA.md and OPEN_POLICY_QUESTIONS.md. Roles 03 and 04 can follow using the same files. Upload `roles/ROLE_02_....md` in a new session.
