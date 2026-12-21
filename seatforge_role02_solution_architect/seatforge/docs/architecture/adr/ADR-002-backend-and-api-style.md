# ADR-002: Backend framework and API style
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-002, R-042

## Context
One implementable backend is needed that is easy to test, enforces a contract, and can host async jobs without extra infrastructure.

## Decision
Node.js 22 LTS + TypeScript 5 + NestJS 10 with the Fastify adapter. REST over JSON, contract-first: `docs/architecture/openapi.yaml` is authoritative. Request bodies, query and path parameters are validated at runtime by Ajv compiled from the same document; response validation is enabled in tests and development. Data access uses Kysely (typed SQL builder) over `pg`; no ORM. Logging with pino (JSON). Role guard reads `x-roles` metadata compiled from the contract.

## Consequences
Controllers are thin; business logic lives in services. Contract drift is caught by tests that fail on a response not matching its schema. Changing an endpoint means changing openapi.yaml first (Role 02).
