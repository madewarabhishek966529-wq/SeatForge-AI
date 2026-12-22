# SeatForge architecture and delivery plan

This repository is a modular monolith for deterministic examination planning. The
solution-architect handoff under `seatforge_role02_solution_architect/seatforge/`
contains the detailed contract, ADRs, OpenAPI definition, RBAC matrix, data-flow
model, deployment topology, and performance targets. Those documents are the
design authority; this file explains how implementation proceeds in this repo.

## Target system

```text
React/Vite SPA
        |
REST API (Node + TypeScript; contract validation, auth, RBAC)
        |
PostgreSQL 16 (domain data, sessions, queue, leases, audit, exports)
        |
Worker process -> pure allocation/roster engines
```

The current starter uses Express and SQLite so the deterministic engine can be
run locally without infrastructure. It is a development adapter, not the final
production topology. The migration to the target topology is staged so each
increment remains testable.

## Bounded contexts

- **Auth and users:** server-side sessions, Argon2id passwords, CSRF, RBAC.
- **Exam sessions:** lifecycle, subjects, revision counters, operation lease.
- **Candidates/imports:** staged CSV/XLSX imports, row errors, transactional commit.
- **Rooms/seats:** stable seat IDs, layout validation, blocked/reserved/accessibility.
- **Allocation:** snapshot, deterministic run, independent validation, diagnostics.
- **Roster:** availability, qualification, overlap/workload constraints.
- **Publishing:** immutable versioned snapshots and publish gates.
- **Exports/audit:** PDF/CSV artifacts and append-only audit history.

## Invariants that must never be violated

1. A candidate and seat occur at most once in an allocation run.
2. Hard constraints are never silently relaxed.
3. The same canonical input and engine version produce the same output.
4. Published plans are immutable; changes create a new draft/version.
5. Every protected mutation is authorized server-side and audited.
6. Long-running allocation/roster operations are idempotent and leased per session.

## Delivery sequence

### Phase 0 — foundation (current)

- Workspace TypeScript project references and package scripts.
- Keep the engine pure and independently executable.
- Add contract and architecture documents to the implementation workflow.

### Phase 1 — domain persistence

- Replace the SQLite adapter with PostgreSQL migrations from the architecture.
- Add repositories and transactions for institution, users, sessions, subjects,
  candidates, rooms, seats, revisions, and audit entries.
- Add seed data and a health/readiness endpoint.

### Phase 2 — API platform

- Implement the OpenAPI operations under `docs/architecture/openapi.yaml`.
- Add request/response validation, error envelopes, auth, RBAC, CSRF,
  `If-Match`, `Idempotency-Key`, and operation leases.

### Phase 3 — allocation and roster workflows

- Persist canonical snapshots and run states (`QUEUED`, `RUNNING`, terminal).
- Claim jobs with PostgreSQL `FOR UPDATE SKIP LOCKED`.
- Execute pure engines in worker threads and persist diagnostics/validation.

### Phase 4 — publication and exports

- Implement draft-to-published snapshot copying and publish gates.
- Generate PDF/CSV from one read transaction over persisted version data.

### Phase 5 — SPA and quality gates

- Build the role-aware React screens from the UI/UX handoff.
- Add API integration, RBAC, property/invariant, accessibility, and Playwright tests.
- Add CI, migrations checks, security checks, backups, and deployment packaging.

## Working rules

- `packages/allocation-engine` must not import HTTP, database, filesystem, or clock
  APIs.
- `packages/shared-types` is the only cross-layer contract package.
- New endpoints must first be represented in OpenAPI and RBAC.
- Every mutation needs a transaction, an audit event, and a concurrency strategy.
- Every feature is complete only when its happy path, failure path, and access
  restrictions are tested.

## Current known gap

The starter implementation is not yet production-complete: it has no auth,
contract validation, PostgreSQL persistence, queue, publication service, export
service, or finished planner UI. Development should follow the phases above and
should not treat the current health/allocate endpoints as the final API surface.
