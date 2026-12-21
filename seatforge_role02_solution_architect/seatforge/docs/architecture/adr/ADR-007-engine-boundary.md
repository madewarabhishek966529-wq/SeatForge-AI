# ADR-007: Engine boundary and execution
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-017, R-018, R-019, R-022

## Context
R-017 and R-019 need reproducible results and an independent validator. Engines can run for up to 120 s (OPQ-15) and must not block the API.

## Decision
`packages/allocation-engine` is a pure TypeScript library: `allocate(snapshot) -> result`, `validateAllocation(snapshot, result) -> validation`, `generateRoster(snapshot) -> result`, `validateRoster(snapshot, result) -> validation`. Rules: no IO, no `Date`, no `Math.random`, no environment access, no locale-dependent functions, integer arithmetic only, ordering by code-point comparison of business keys. The validator must not import allocator code. The worker runs engines inside `worker_threads` with a time limit and memory cap and cancels via termination. The API imports only validators (for the publish re-check). Engine types are owned by Role 06; the API-level enums in shared-types are a projection.

## Consequences
The engine is unit and property testable without a database. A timeout or crash becomes run status FAILED with `RunFailure`; the lease is released by the worker or by lease expiry.
