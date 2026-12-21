# ADR-008: Concurrency control, idempotency and operation lease
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-023, R-027, R-028

## Context
Two coordinators may allocate or publish at the same time (R-023); retries must not duplicate work; publish must be atomic (R-028).

## Decision
(1) Row-level optimistic concurrency: `version` integer, ETag/If-Match, 409 VERSION_CONFLICT. (2) Idempotency-Key on commit, allocation, roster and publish, stored in `idempotency_keys` for 24 h. (3) Per-session **operation lease**: `exam_sessions.active_operation` (NONE, ALLOCATION, ROSTER, PUBLISH), `lease_owner`, `lease_expires_at`; acquired with a compare-and-set UPDATE (`WHERE active_operation IS NULL OR lease_expires_at < now()`); the worker heartbeats every 15 s with a 5 min lease. A request that finds a live lease gets 409 ALLOCATION_IN_PROGRESS (allocation or roster holder) or PUBLISH_IN_PROGRESS. (4) Publish additionally runs in one SERIALIZABLE-safe transaction that locks the session row `FOR UPDATE`, recomputes the snapshot hash, and compares with the run (STALE_SNAPSHOT on mismatch). (5) Version numbers are allocated inside the publish transaction with a unique `(session_id, version_number)` constraint.

## Consequences
Allocation and roster share one lease because the roster depends on allocation output. Long runs never hold a database transaction or advisory lock open. Role 04 provides the constraints; Role 05 implements the CAS statements.
