# ADR-004: Tenancy model
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-051, A-05

## Context
P0 serves one institution (A-05). P1 lists multi-tenant management (R-051).

## Decision
Single-tenant deployment with `institution_id` on every tenant-owned table and in every unique constraint. The API resolves `institution_id` from the authenticated user; clients never send it. A single `institutions` row is seeded at installation.

## Consequences
Multi-tenant is a P1 change in guards and administration screens, not a schema rewrite. Risk: forgetting `institution_id` in a query; mitigated by Kysely helper that adds the filter and by integration tests.
