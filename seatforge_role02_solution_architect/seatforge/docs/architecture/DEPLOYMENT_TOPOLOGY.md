# SeatForge - Deployment Topology
Version 1.0 | Owner of pipelines and files: Role 10 | Requirements: R-039, R-040

## 1. Topology (single host, Docker Compose)
```mermaid
flowchart LR
  U[Browser] -->|HTTPS 443| P[proxy: Caddy]
  P -->|static| W[web: nginx or Caddy file server]
  P -->|/api/v1| A[api: NestJS]
  A --> D[(postgres 16)]
  K[worker: same image as api] --> D
  M[migrate: one-shot job] --> D
  D --- V[(volume pgdata)]
  B[backup job] --> D
  B --> BV[(volume or object store: backups)]
```
| Service | Image / command | Ports | Notes |
|---|---|---|---|
| proxy | caddy:2 | 80, 443 (public) | TLS, HSTS, CSP, gzip, request size limit 12 MB, serves SPA files |
| api | seatforge-api: `node dist/main.js` | 3000 (internal) | stateless; health check `/api/v1/health` |
| worker | seatforge-api: `node dist/worker.js` | none | claims jobs; scale by replicas, lease prevents double runs |
| migrate | seatforge-api: `node dist/migrate.js` | none | runs `db/migrations` before api and worker start; exits 0 |
| postgres | postgres:16 | 5432 (internal only) | volume `pgdata`; separate DB roles: `seatforge_migrator`, `seatforge_app`, `seatforge_readonly` |
| backup | postgres:16 + cron | none | nightly `pg_dump -Fc`, keep 14 daily and 8 weekly; copy off host |
Development: `docker compose up` (one command) starts postgres, migrate, api, worker, web dev server with hot reload; seeds load only when `SEED_DEV_DATA=true`.

## 2. Environments
| Env | Purpose | Data |
|---|---|---|
| local | developer machine via compose | synthetic seeds |
| ci | GitHub Actions service containers | synthetic fixtures |
| staging | optional single host, same compose | synthetic |
| prod | Rack It Up 2026 deployment | real candidate data; backups, TLS, restricted access |

## 3. Configuration (variable names; values are never committed; Role 10 writes `.env.example`)
`DATABASE_URL`, `DATABASE_MIGRATOR_URL`, `SESSION_ABSOLUTE_HOURS`, `SESSION_IDLE_MINUTES`, `COOKIE_SECURE`, `PUBLIC_ORIGIN`, `ARGON2_MEMORY_KIB`, `ARGON2_ITERATIONS`, `ENGINE_TIME_LIMIT_SECONDS`, `ENGINE_HEAP_MB`, `IMPORT_MAX_BYTES`, `IMPORT_MAX_ROWS`, `LOG_LEVEL`, `SEED_DEV_DATA`, `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD` (first start only, forced change on first login), `METRICS_ENABLED`.
All have safe defaults except secrets; the app refuses to start in production with the dev admin password or `COOKIE_SECURE=false`.

## 4. Migrations
Forward-only SQL (node-pg-migrate), transactional per file, executed by the `migrate` service before the API starts. Expand then contract: add columns nullable, backfill, switch code, drop later. A migration that cannot be rolled forward is restored from backup. CI applies all migrations to an empty database and re-runs them to prove nothing is re-applied (US-027).

## 5. CI/CD (GitHub Actions)
Pipeline on pull request: install -> lint -> typecheck -> build -> unit -> integration (Testcontainers) -> E2E (compose + Playwright) -> determinism job (two runners compare hashes) -> security scans (dependency audit, secret scan, Semgrep). Merge blocked on any failure. Main branch builds and pushes images tagged with the commit SHA to the registry chosen by Role 10; deployment is a manual `docker compose pull && up -d` with the migrate step. No `git push` or deployment without owner authorisation.

## 6. Release and rollback
Tag `vX.Y.Z` after QA (Role 08) and Security (Role 09) sign-offs. Rollback: redeploy previous image tag; if a migration ran, restore the pre-release backup (taken automatically by the release script) because migrations are forward-only.

## 7. Scaling notes
Vertical first. API replicas are stateless (sessions in PostgreSQL). Worker replicas are safe because of job claims and session leases. PostgreSQL read replicas are not required for the sizing in NFR_BENCHMARKS.md.
