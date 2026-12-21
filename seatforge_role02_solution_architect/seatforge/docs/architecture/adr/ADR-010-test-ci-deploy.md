# ADR-010: Test tooling, CI and deployment
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-040, R-044, R-042

## Context
R-040 and R-044 require layered tests, CI on every pull request and a one-command local start.

## Decision
Unit: Vitest. API integration: Supertest against a real PostgreSQL via Testcontainers. E2E: Playwright against docker compose. Property tests: fast-check (engines, canonicalisation). Security: Semgrep, dependency audit and secret scan in CI. CI: GitHub Actions (lint, typecheck, build, unit, integration, E2E, determinism job on two runners). Packaging: Docker images for web, api (also worker) and PostgreSQL via compose; Caddy as reverse proxy.

## Consequences
Docker is required on developer machines and CI. Role 10 owns the pipeline files; Role 08 and 09 own the test content.
