# SeatForge Architecture (Implemented)

SeatForge is implemented as a modular TypeScript monorepo running zero-Docker on **Node 24 + Express + SQLite (WAL mode)** and **React 18 + Vite 5**.

```text
React 18 + Vite SPA (16 lazy-loaded screens, GPU-composited 120fps SeatMap)
        |  (same-origin /api proxy, HttpOnly cookie + X-CSRF-Token)
Express REST API (/api/v1, RBAC, scrypt auth, idempotency, rate limits)
        |
SQLite (WAL, foreign_keys=ON, immutability & append-only triggers)
        |
Pure Deterministic Engines (@seatforge/allocation-engine v2.0.0)
```

## Key Guarantees

1. **Strict Determinism**: `packages/allocation-engine` uses RFC 8785 canonical JSON, UTF-16 code-point ordering, integer-only scores (0–1000), and zero clock/randomness/IO calls. Verified against the Role 02 SHA-256 vector (`e8893c30...`).
2. **Independent Validation**: Every allocation and roster run is verified by an independent validator (`validateAllocation` / `validateRoster`) that rebuilds lookups from scratch. Infeasible runs return `assignments: []` with explicit causes (`INSUFFICIENT_SEATS`, `NO_ELIGIBLE_ROOM`, `SEPARATION_UNSATISFIABLE`).
3. **Immutable Published Versions**: SQLite triggers reject `DELETE` on `plan_versions` and all `UPDATE`/`DELETE` on `plan_version_assignments`, `plan_version_duties`, `plan_version_rooms`, and `audit_entries`. Only `ACTIVE -> SUPERSEDED` status transitions are permitted on `plan_versions`.
4. **Byte-Identical Exports**: Zero-dependency PDF 1.4 vector engine sets `/CreationDate` and `/ModDate` to `publishedAt`, yielding identical SHA-256 `X-Export-Checksum` values on repeated downloads. CSV exports neutralize spreadsheet formula injection (CWE-1236).
5. **120fps UI Performance**:
   - Design tokens (`tokens.css`) switch themes via `data-theme` attribute with zero React re-renders.
   - `SeatMap` pan/zoom mutates `translate3d(...) scale(...)` directly on a DOM ref inside `requestAnimationFrame`.
   - `React.memo` on `SeatCell` with CSS `contain: layout style paint` and viewport containment.
   - `React.lazy` route code splitting + `React.startTransition` navigation.

## Security Controls

- Server-side `user_sessions` stored as SHA-256 hashes in SQLite (`HttpOnly; SameSite=Lax`).
- Password hashing via `scrypt` + `timingSafeEqual`; constant-time dummy verification for unknown emails.
- Account lockout (5 failures / 15 min → 423), idle session timeout (30 min), and immediate session revocation on deactivation.
- Mandatory `X-CSRF-Token` validation on all non-GET/HEAD authenticated routes.
- Safe CSV/XLSX import parsing (10 MB / 20,000-row cap, ZIP-bomb entry & uncompressed size guards).
- Server-side RBAC separation of duties enforced on every protected route.
