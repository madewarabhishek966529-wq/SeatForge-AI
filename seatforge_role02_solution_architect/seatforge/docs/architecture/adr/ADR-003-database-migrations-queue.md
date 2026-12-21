# ADR-003: Database, migrations and job queue
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-039, R-022

## Context
State must be persistent, transactional and queryable. Jobs, sessions, locks and rate limits should not require extra services.

## Decision
PostgreSQL 16 as the only datastore. Migrations: forward-only SQL files run by node-pg-migrate from `db/migrations` (Role 04 writes them). Async jobs: a `jobs` table claimed with `SELECT ... FOR UPDATE SKIP LOCKED`, heartbeat column, 5-minute lease. Sessions, idempotency keys and login attempts are tables. JSONB is used for snapshots and configuration; relational columns for everything queried.

## Consequences
One backup target and one failure domain. Throughput is sufficient for the sizing in OPQ-15 (20,000 candidates per session). If concurrency grows beyond one institution, ADR-004 and a queue service can be revisited by a new ADR.
