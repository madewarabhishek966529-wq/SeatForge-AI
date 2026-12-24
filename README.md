# SeatForge (Rack It Up 2026)

A zero-Docker, zero-PostgreSQL modular monorepo for **deterministic examination seating allocation**, **interactive 120fps seat-map editing**, **conflict-aware invigilator rostering**, **immutable version publishing**, and **byte-identical PDF/CSV exports**.

## Quick Start

1. **Install dependencies** (already installed if cloned locally):
   ```bash
   npm install
   ```
2. **Start the API server** (auto-migrates SQLite in WAL mode and seeds demo data on first run):
   ```bash
   npm run dev:api
   ```
3. **Start the Web UI** (in a second terminal; proxies `/api` to `http://localhost:3000`):
   ```bash
   npm run dev:web
   ```
4. **Open** `http://localhost:5173` and sign in with any of the quick-fill dev accounts:

| Role | Email | Password |
|---|---|---|
| Exam Coordinator | `coordinator@seatforge.edu` | `CoordPass2026!` |
| Administrator | `admin@seatforge.edu` | `AdminPass2026!` |
| Invigilator | `invigilator@seatforge.edu` | `InvigPass2026!` |
| Viewer / Auditor | `auditor@seatforge.edu` | `AuditPass2026!` |

## Commands

| Command | Purpose |
|---|---|
| `npm run typecheck` | Strict TypeScript check across all packages and apps |
| `npm run build` | Compile backend/packages and build code-split Vite bundle |
| `npm run test:engine` | Determinism vector, purity sandbox, 200 property tests, validator tests & 2,000-candidate benchmark |
| `npm run test:api` | End-to-end API, auth/CSRF/lockout, RBAC, immutability trigger & PDF/CSV export checksum tests |
| `npm test` | Run all test suites |
| `npm run seed` | Manually run idempotent development seed (`db/seeds/dev_seed.ts`) |

## Structure

- `packages/shared-types/` — Canonical DTOs, enums, error codes, constants, and RBAC operation map
- `packages/allocation-engine/` — Pure, deterministic allocation & roster engines + independent validators (no clock/randomness/IO)
- `db/migrations/` — Forward-only SQLite schema with immutability & append-only triggers
- `db/seeds/` — Idempotent synthetic development seed script
- `apps/api/` — Express + TypeScript backend (`better-sqlite3` WAL, scrypt auth, CSRF, RBAC, safe CSV/XLSX parser, deterministic PDF 1.4 vector generator)
- `apps/web/` — Vite + React 18 frontend with 16 lazy-loaded screens, light/dark WCAG AA tokens, and GPU-composited 120fps `SeatMap`
- `tests/api.integration.test.ts` — Full-stack integration & security test suite
- `roles/` & `shared/` — Product & role PRDs (source specifications)
