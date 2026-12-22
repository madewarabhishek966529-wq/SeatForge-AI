# SeatForge (Rack It Up 2026) — SQLite Edition

A zero-Docker, zero-PostgreSQL monorepo for deterministic examination seating allocation, seat map validation, and conflict-aware invigilator rostering.

## Quick Start (Local)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Initialize environment:**
   ```bash
   cp .env.example .env
   ```
3. **Run the allocation engine & invariant tests:**
   ```bash
   npx tsx packages/allocation-engine/tests/engine.test.ts
   ```
4. **Run the API (SQLite persistent storage):**
   ```bash
   npm run dev --workspace=apps/api
   ```
5. **Run the Web UI:**
   ```bash
   npm run dev --workspace=apps/web
   ```

## Included Structure
- `packages/shared-types/` — Shared TypeScript DTOs & enums
- `packages/allocation-engine/` — Pure deterministic allocation engine, independent validator, roster engine & automated tests
- `db/migrations/001_initial_schema.sql` — SQLite schema with immutability & append-only triggers
- `apps/api/` — Express + TypeScript backend wired to SQLite (`better-sqlite3`) and the allocation engine
- `apps/web/` — Vite + React + TypeScript frontend starter
- `tests/invariants/independent_checker.ts` — Standalone invariant verification helper
