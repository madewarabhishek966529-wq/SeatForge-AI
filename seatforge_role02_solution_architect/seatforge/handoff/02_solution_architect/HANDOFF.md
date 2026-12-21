---
role: 02_solution_architect
handoff_version: 1
status: COMPLETE
mode: A
inputs_used: [docs/product/PRD.md, docs/product/USER_STORIES.md, docs/product/ACCEPTANCE_CRITERIA.md, docs/product/OPEN_POLICY_QUESTIONS.md, docs/product/DECISION_LOG.md, docs/product/TRACEABILITY_MATRIX.md]
inputs_missing: [existing code, stakeholder approval of OPQ policy defaults]
contracts_owned:
  - {name: openapi.yaml (HTTP API contract), version: 1.0.0, path: docs/architecture/openapi.yaml}
  - {name: ADR-001..ADR-011, version: 1.0, path: docs/architecture/adr/}
  - {name: RBAC matrix, version: 1.0, path: docs/architecture/RBAC_MATRIX.md}
  - {name: shared-types DTOs, version: 1.0.0, path: packages/shared-types/}
  - {name: Determinism and versioning model, version: 1.0, path: docs/architecture/DETERMINISM_AND_VERSIONING.md}
  - {name: Engine boundary rules, version: 1.0, path: docs/architecture/adr/ADR-007-engine-boundary.md}
contracts_consumed:
  - {name: Requirement IDs and priorities, version: 1.0, path: docs/product/PRD.md}
  - {name: Story and acceptance-criteria IDs, version: 1.0, path: docs/product/ACCEPTANCE_CRITERIA.md}
  - {name: Policy defaults, version: 1.0 (PROPOSED-DEFAULT), path: docs/product/OPEN_POLICY_QUESTIONS.md}
---
# Handoff - Solution Architect

## Summary (5 lines max)
- One stack chosen and recorded in 11 ADRs (React/Vite, NestJS, PostgreSQL 16, local auth with server-side sessions, PDFKit, pure engine in worker threads).
- OpenAPI 3.0.3 contract with 77 operations, 49 error codes, 4-role RBAC matrix generated from the same source; shared-types generated from it.
- Determinism model: canonical JSON + SHA-256, session operation lease, atomic publish, immutability by privileges and triggers.
- NFR targets, deployment topology, C4 and data-flow/trust-boundary inputs for Security written.
- Nothing is implemented; benchmarks are targets, not measurements.

## Files created / changed
docs/architecture/: ARCHITECTURE.md, C4.md, adr/ADR-001..ADR-011 (11 files), openapi.yaml, RBAC_MATRIX.md, DETERMINISM_AND_VERSIONING.md, NFR_BENCHMARKS.md, DEPLOYMENT_TOPOLOGY.md, DATAFLOW_TRUST_BOUNDARIES.md, tools/spec.py and tools/build.py (generator for openapi.yaml, shared-types and RBAC matrix; authoring aid, the YAML remains the contract).
packages/shared-types/: package.json, package-lock.json, tsconfig.json, README.md, src/{index,enums,dto,errors,operations,constants}.ts.
handoff/02_solution_architect/HANDOFF.md.

## Decisions (D-##: decision - reason)
- D-011: Server-side sessions in PostgreSQL instead of JWT - immediate revocation on deactivation (R-001, US-001 AC-4).
- D-012: Single per-session operation lease shared by allocation, roster and publish - roster depends on allocation output and R-023 requires one operation at a time.
- D-013: STALE is computed from revision counters, not stored flags - cannot be missed by a code path (R-013).
- D-014: Runs are asynchronous (202 + polling) - runs can take up to 120 s (R-022).
- D-015: Roster depends on a named allocation run; publish takes both run ids - makes the published pair explicit (R-029).
- D-016: Draft versions are modelled as working data copied from ACTIVE (`startDraftVersion`) - satisfies "edit = new version" and AC-007-4 without mutable published rows (R-027).
- D-017: Availability is institution-level (not per session) and marks overlapping rosters stale - invigilators serve several sessions (R-024, OPQ-04).
- D-018: createUser returns a one-time temporary password - email is P1 (R-003, R-050).
- D-019: Legacy `xlsx` package not used; ExcelJS with archive pre-checks - known parsing vulnerabilities (R-042).
- D-020: `ErrorCode` includes the codes named in PM criteria plus additions (for example SESSION_PUBLISHED_LOCKED, PUBLISH_BLOCKED, RUN_NOT_USABLE) - needed to implement the criteria.

## Assumptions (A-##: what was assumed because an input was missing - who must confirm)
- A-10: Product docs v1.0 and the PROPOSED-DEFAULT policy values are used as is until approved - Project owner (OPQ-01..OPQ-19).
- A-11: Node 22 LTS, PostgreSQL 16, Docker available on target hosts - Project owner / Role 10.
- A-12: A single host is sufficient for Rack It Up 2026 sizing (OPQ-15) - Project owner.
- A-13: Candidate email and accessibility flag are kept in the database but excluded from engine snapshots and exports (email) - Role 09 / Exam Controller.
- A-14: No outbound email in P0, so account activation relies on the temporary password flow - Project owner.
- A-15: Roster duty time equals the session time window for every assigned room - Role 06 may refine with a change request.

## Requirements covered (R-### list) and NOT covered (with reason)
Covered with module, persistence and operations (ARCHITECTURE.md section 8): R-001..R-045 (R-043, R-044, R-045 are mapped to client/test roles because they have no API surface).
Not covered: R-046..R-053 (P1, architecture hooks only, see section 8) and R-054..R-057 (non-goals).

## Verification performed (commands run, results; "not run" if not run - never claim untested things work)
- `python3 docs/architecture/tools/build.py`: generated openapi.yaml, shared-types sources and RBAC matrix - run.
- openapi-spec-validator on openapi.yaml: valid OpenAPI 3.0.3, 77 unique operationIds - passed.
- `npx tsc --noEmit` in packages/shared-types: compiled without errors - passed.
- Cross-check: all 27 error/rule tokens named in docs/product/ACCEPTANCE_CRITERIA.md exist in the contract - passed.
- Cross-check: every operationId referenced in the feature table exists; every P0 requirement R-001..R-042 maps to at least one operation or module - passed (generator assertion).
- Worked hash example in DETERMINISM_AND_VERSIONING.md was computed with Python hashlib - run.
- Not run: any API server, database, migrations, engine, PDF generation, performance measurement, security review.

## Open questions
1. OPQ-18: confirm Administrator cannot publish and read-only access (DEV-01..DEV-04 in RBAC_MATRIX.md).
2. OPQ-14: publish requires a complete roster with zero shortfall - confirm, because it blocks publishing a seating plan when invigilators are short.
3. Should the roster duty window equal the whole session window (A-15) or per-subject durations?
4. Confirm Argon2id parameters and the temporary-password model with Role 09.

## Requests to other roles (role | request | blocking yes/no)
- 01 Product Manager | Confirm DEV-01..DEV-04 and the new error codes (D-020); add AC for startDraftVersion/discardDraftVersion and manual roster duties if desired | no
- 03 Designer | Screens must follow the operation list and async run states (QUEUED/RUNNING/terminal); define polling UX and DRAFT watermark | no
- 04 Database | Tables are indicative (ARCHITECTURE.md section 4/8): add institution_id everywhere, row `version` columns, session lease and revision columns, immutability privileges and triggers, append-only audit, idempotency_keys, jobs, user_sessions, export_artifacts | yes
- 05 Backend | Implement openapi.yaml exactly; compile Ajv from it; implement lease, idempotency, ETag rules from ADR-008 and DETERMINISM_AND_VERSIONING.md | yes
- 06 Allocation | Implement the four pure functions per ADR-007 and the snapshot in DETERMINISM_AND_VERSIONING.md section 3; document tie-breaks; confirm HardRule and warning enums map to your types; add the section 12 test vector | yes
- 07 Frontend | Consume only @seatforge/shared-types; use `permissions` from getCurrentUser for gating; send If-Match, Idempotency-Key and X-CSRF-Token | no
- 08 QA | Use RBAC_MATRIX.md for the endpoint x role test; use NFR_BENCHMARKS.md datasets | no
- 09 Security | Review DATAFLOW_TRUST_BOUNDARIES.md and ADR-005, ADR-011 | no
- 10 DevOps | Compose services, env var names, CI stages as in DEPLOYMENT_TOPOLOGY.md | no

## Risks (RISK-##: description | severity | mitigation)
- RISK-13: Contract and code drift | Medium | Ajv runtime validation from openapi.yaml, response validation in tests
- RISK-14: Single PostgreSQL carries queue, sessions and data | Medium | sizing targets, indexes, monitor queue depth; revisit by ADR if exceeded
- RISK-15: Draft/copy-back model (startDraftVersion) is complex for Roles 04 and 05 | Medium | prototype early in M4; integration tests for N -> N+1
- RISK-16: Engine cannot meet 120 s at L within heap cap | High | benchmark in M3 before UI work on large datasets
- RISK-17: Temporary password handoff weakens onboarding security | Medium | forced change at first login, shown once, Role 09 review

## Known limitations
Table names and columns are indicative; Role 04 owns DDL. Roster duty times and engine type names are Role 06 decisions. No P1 design. Performance numbers are unmeasured targets. `x-roles` own/pub scope rules are prose in RBAC_MATRIX.md, not machine-enforced by the schema.

## Next dependency (who should go next and what they need from this role)
Role 03 (Designer) and Role 04 (Database) can start in parallel: both need openapi.yaml, RBAC_MATRIX.md and ARCHITECTURE.md; Role 04 also needs DETERMINISM_AND_VERSIONING.md. Role 06 needs ADR-007 and the same determinism document. Upload one `roles/ROLE_0X_....md` per new session.
