# SeatForge - NFR Benchmarks
Version 1.0 | Sizing is PROPOSED-DEFAULT (OPQ-15). Measured by Role 08 on the reference environment; numbers below are targets, not results. Nothing has been measured yet.

## 1. Datasets
| Name | Candidates | Rooms (seats each) | Subjects | Invigilators | Use |
|---|---|---|---|---|---|
| S | 500 | 10 (60) | 3 | 30 | Functional and quick CI |
| M (default) | 5,000 | 100 (60) | 8 | 250 | Performance gate |
| L (maximum) | 20,000 | 400 (60) | 20 | 1,000 | Limit and soak |
Generation: seeded fixture generator in `db/seeds` (Role 04) with fixed random seed, synthetic names only, no real candidate data.

## 2. Reference environment
API/worker: 2 vCPU, 4 GB RAM. PostgreSQL 16: 2 vCPU, 4 GB, SSD. Single host via Docker Compose. Network latency to client under 50 ms. Warm caches; 5 consecutive runs, p95 reported.

## 3. Targets
| Operation | Dataset | Target (p95) | Requirement |
|---|---|---|---|
| Read endpoints (lists, details) | M | <= 500 ms | R-041 |
| Write endpoints (single record) | M | <= 1 s | R-041 |
| Login | any | <= 2 s (includes Argon2id) | US-001 |
| Dashboard / pipeline | M | <= 2 s | R-037 |
| Candidate import preview (parse + validate) | 5,000 rows CSV | <= 5 s | R-006 |
| Candidate import preview | 20,000 rows CSV or XLSX | <= 20 s | R-006 |
| Import commit | 5,000 rows | <= 5 s | R-010 |
| Allocation run | M | <= 30 s | R-022 |
| Allocation run | L | <= 120 s | R-022 |
| Validator | M / L | <= 3 s / <= 10 s | R-019 |
| Roster generation | M / L | <= 10 s / <= 30 s | R-025 |
| Publish transaction | M / L | <= 5 s / <= 15 s | R-027 |
| PDF (each of four) | M | <= 30 s | R-031 |
| CSV export | M / L | <= 5 s / <= 15 s | R-032 |
| Audit log page (100 rows) | 100,000 entries | <= 2 s | R-035 |
| Session revocation after deactivation | any | <= 60 s (design: immediate) | US-001 |

## 4. Capacity and resource limits
| Item | Limit |
|---|---|
| Concurrent interactive users | 50 (rate limit 300 requests/min/user) |
| Concurrent runs | 1 per session; up to 4 sessions in parallel per worker host |
| Upload | 10 MB, 20,000 rows, 1 file |
| Engine worker thread | 120 s default cap (L), 1 GB heap cap |
| Snapshot JSONB size | <= 25 MB (L) |
| Seat grid | 50 x 50 per room |
| Pagination | pageSize <= 100 |

## 5. Observability
- Structured JSON logs (pino): timestamp, level, requestId, userId, role, route, status, durationMs; no passwords, tokens, candidate names or emails (names masked).
- `X-Request-Id` on every response; same id in error envelope and audit entry.
- Metrics endpoint `/metrics` (internal network only): request duration histogram by operationId, active leases, job queue depth, run duration by dataset size, DB pool usage.
- Health: `getHealth` (database ping, engine version). Alerts (Role 10): 5xx rate > 1% for 5 min, queue depth > 10 for 10 min, lease older than 10 min, integrity job mismatch.
- Audit log is a product feature, separate from operational logs.

## 6. Measurement method
1. Seed dataset M and L with the fixed generator.
2. Run k6 scripts (Role 08) for API endpoints; time engine and PDF steps from run records (`durationMs`) and logs.
3. Record commands, machine description and p50/p95 per operation in `docs/qa/PERFORMANCE_REPORT.md`.
4. A target missed twice on the reference environment is a defect (BUG-###) and a Role 02 review item.

## 7. Backup and recovery targets (PROPOSED)
RPO 24 h (nightly pg_dump) or 15 min if WAL archiving is enabled; RTO 4 h; restore drill before release.
