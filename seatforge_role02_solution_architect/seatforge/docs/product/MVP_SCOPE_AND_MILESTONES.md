# SeatForge - MVP Scope and Milestones
Version 1.0 | Event: Rack It Up 2026

## MVP = all P0
45 P0 requirements (R-001..R-045). P1 (R-046, R-047, R-048, R-049, R-050, R-051, R-052, R-053) and non-goals (R-054, R-055, R-056, R-057) are excluded.

## Milestones
| ID | Name | Content | Requirements | Stories | Exit criteria |
|---|---|---|---|---|---|
| M1 | Foundation | Auth, RBAC, users, sessions, subjects, DB, CI, dashboard shell | R-001,R-002,R-003,R-004,R-005,R-037,R-039,R-040 | US-001..US-004, US-026, US-027 | Login, role matrix tests, session and subject CRUD pass; fresh clone starts in one command; CI green; migrations run on empty DB. |
| M2 | Data in | Candidate import, candidate list, rooms, seat maps | R-006..R-013 | US-005..US-009 | Import happy path and all error cases pass; seat map persists; STALE handling verified; atomic commit failure test passes. |
| M3 | Engine | Allocation config, deterministic engine, validator, diagnostics, preview | R-014..R-023,R-038 | US-010..US-016 | Determinism hash equal over 100 runs; property tests >= 1,000 cases with 0 hard violations; infeasibility report verified; concurrency tests pass; performance targets measured. |
| M4 | Roster and publish | Availability, roster, publish versioning, history, audit | R-024..R-030,R-034,R-035 | US-017..US-020, US-023, US-024 | Roster has 0 conflicts; publish atomicity and immutability tests pass (API and SQL); audit append-only verified. |
| M5 | Outputs and hardening | PDF/CSV, role-scoped views, security, accessibility, performance | R-031..R-033,R-036,R-041..R-043 | US-021, US-022, US-025, US-028, US-029 | Exports match DB for 100% of values; role tests pass; 0 Critical/High security findings; accessibility scan clean. |
| M6 | Release candidate | Full journey E2E, docs, QA sign-off | R-044,R-045 and all P0 | All stories | Full E2E journey passes on persistent DB; every P0 R-### has evidence; placeholder scan 0; QA and Security sign-offs recorded. |

Dates are not set: no calendar constraints were supplied (A-01). The owner assigns dates after M1 planning.

## Release exit criteria
1. All P0 acceptance criteria pass with recorded evidence (Role 08 report).
2. 0 open Critical/High security findings (Role 09 has release veto).
3. Determinism hash test and validator tests pass in CI.
4. Full E2E journey passes on a persistent PostgreSQL database.
5. Exports match persisted data for 100% of checked values.
6. Placeholder scan returns 0 hits in P0 workflows.
7. Setup documentation verified by a fresh-clone run.
8. Open policy questions OPQ-01..OPQ-19 are approved or their defaults are accepted in writing.
