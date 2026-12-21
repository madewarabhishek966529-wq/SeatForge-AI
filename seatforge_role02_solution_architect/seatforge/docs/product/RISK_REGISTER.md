# SeatForge - Risk Register
| ID | Risk | Severity | Mitigation |
|---|---|---|---|
| RISK-01 | Policy answers arrive late or differ from defaults, forcing rework of rules, limits and roster logic | High | Defaults recorded in OPEN_POLICY_QUESTIONS.md; policy values live in settings (R-038), not code |
| RISK-02 | Non-determinism creeps in (unstable sort ties, DB row order, floating-point scores, time-based seeds) | High | R-017 hash test over 100 runs on 2 machines; canonical ordering by candidate_id; Role 06 documents tie-breaks |
| RISK-03 | Engine too slow for 20,000 candidates / 400 rooms | High | Early benchmark in M3; targets in OPQ-15; fall back to reduced target only with owner approval |
| RISK-04 | Plans that look valid but violate a rule | High | Independent validator (R-019) plus property tests; publish gate (R-029) |
| RISK-05 | Concurrent allocate/publish corrupts state | High | R-023 and R-028 with 2-client tests; DB-level locking by Role 04/05 |
| RISK-06 | Dirty import data (encodings, duplicates, formula injection, zip bombs) | Medium | R-006..R-008, US-006, US-028 hardening |
| RISK-07 | PDF output differs from stored data or is unreadable at scale | Medium | R-033 automated extraction compare; pagination and Unicode tests |
| RISK-08 | Scope creep from P1 items into P0 | Medium | P1 items have no stories in v1.0; changes via DECISION_LOG only |
| RISK-09 | Roles interpret requirements differently across sessions | Medium | Fixed IDs and conventions; Integrator conflict log; traceability matrix |
| RISK-10 | Candidate PII exposure | High | R-036, R-042, R-046; least-privilege views; no real data in repo |
| RISK-11 | Seat-map editor usability and accessibility for large grids | Medium | R-043; keyboard editing and text summary; Role 03 prototype review |
| RISK-12 | Time-zone or date errors in session and availability overlap checks | Medium | OPQ-13; UTC storage; overlap tests at day boundaries |
