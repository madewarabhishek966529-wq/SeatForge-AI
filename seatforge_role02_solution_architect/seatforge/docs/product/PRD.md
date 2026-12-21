# SeatForge - Product Requirements Document
Project: SeatForge for Rack It Up 2026 | Owner role: 01 Product Manager | Version 1.0 | Status: PROPOSED (policy defaults await approval)

## 1. Purpose
SeatForge replaces spreadsheets and manual room planning with deterministic, constraint-based seat allocation, validated seat maps, conflict-aware invigilator rostering, versioned publishing, PDF/CSV exports, an audit log and role-based access control.

## 2. Personas and roles
| Persona / RBAC role | Goal |
|---|---|
| Administrator | Manage institution, users, sessions, rooms, policy defaults |
| Exam Coordinator | Import candidates, run allocation, roster, publish, export |
| Invigilator | View own duties and rooms; give availability |
| Viewer / Auditor | Read published plans and the audit log |

## 3. Core workflows
| ID | Workflow | Scope | Stories |
|---|---|---|---|
| W1 | Access and users | Login, RBAC, user management, settings | US-001, US-002, US-003 |
| W2 | Sessions and subjects | Create session, subjects, dashboard | US-004, US-026 |
| W3 | Candidate import | Upload, preview, validate, commit, list | US-005, US-006, US-007 |
| W4 | Rooms and seat maps | Rooms, seat states, staleness | US-008, US-009 |
| W5 | Allocation configuration | Eligibility, groups, separation rules, weights | US-010 |
| W6 | Allocation run and review | Preview, determinism, validator, infeasibility, warnings | US-011, US-012, US-013, US-014, US-015, US-016 |
| W7 | Invigilator roster | Availability, roster, conflicts | US-017, US-018 |
| W8 | Publish and versions | Publish, immutability, history | US-019, US-020 |
| W9 | Exports | PDF and CSV | US-021, US-022 |
| W10 | Audit and read-only views | Audit log, invigilator and viewer views | US-023, US-024, US-025, US-027, US-028, US-029 |

End-to-end journey: create session -> import candidates -> define subjects, groups, rooms, seat maps, separation rules -> allocation preview -> review warnings/infeasibility -> invigilator roster -> publish immutable versioned plan -> PDF/CSV exports -> audit trail.

## 4. Scope
- **P0 (45 requirements):** auth/RBAC/users; sessions and subjects; candidate import; rooms and seat maps; deterministic engine, validator, diagnostics; invigilator availability and roster; publish versioning and audit; four PDFs; PostgreSQL, migrations, CI, setup docs; QA of core flows and access control.
- **P1 (8):** configurable constraint profiles, bulk edits, analytics, email notifications, multi-tenant management, export branding, version diff, retention jobs.
- **Non-goals (4):** online exam delivery/proctoring, grading, payments, non-deterministic or AI-generated seating (unless the owner approves).

## 5. Allocation rules (product level)
**Hard (never silently relaxed):** candidate assigned at most once per session; one usable seat in an eligible room; a seat holds at most one candidate; capacity and blocked seats honored; only the relevant subject/session; HARD separation rules satisfied.
**Soft (scored and surfaced):** spread same group/subject; balance room occupancy; minimise unused capacity; prefer accessible seats for those who need them; balance invigilator workload.
If hard constraints are infeasible the system produces an explicit infeasibility report and never fabricates a plan (R-020, D-005).

## 6. Permission matrix (PROPOSED, OPQ-18)
Y = allowed, - = denied, own = own records only, all = any person, read = read-only.
| Capability | Administrator | Exam Coordinator | Invigilator | Viewer/Auditor |
|---|---|---|---|---|
| Log in, view own profile | Y | Y | Y | Y |
| Manage users, roles, settings (S-14, S-16) | Y | - | - | - |
| Create / archive sessions (S-03) | Y | Y | - | - |
| Create / delete rooms (S-06) | Y | - | - | - |
| Edit seat maps, subjects (S-07) | Y | Y | - | - |
| Import / edit candidates (S-04, S-05) | - | Y | - | - |
| Configure and run allocation (S-08, S-09) | - | Y | - | - |
| Enter availability (S-10) | - | all | own | - |
| Generate roster (S-11) | - | Y | - | - |
| Publish, version history (S-12) | read | Y | - | read |
| View draft plans | Y | Y | - | - |
| View published plans | Y | Y | own duties/rooms | Y |
| Export drafts (S-13) | - | Y | - | - |
| Export published (S-13) | Y | Y | own roster | Y |
| View audit log (S-15) | Y | - | - | Y |

## 7. Requirements
Every requirement has a measurable criterion or an explicit TBD policy (see OPEN_POLICY_QUESTIONS.md).
| ID | Requirement | Priority | Area | Measurable criterion |
|---|---|---|---|---|
| R-001 | Authentication | P0 | Access | Email+password login; 5 failed attempts in 15 min lock the account for 15 min; idle session timeout 30 min (OPQ-10). |
| R-002 | RBAC enforcement | P0 | Access | Every API endpoint declares allowed roles, checked server-side; 100% of endpoints have one allow test and one deny test; denial returns 403 FORBIDDEN. |
| R-003 | User management | P0 | Access | Administrator can create users, change role, deactivate; the last active Administrator cannot be deactivated or demoted. |
| R-004 | Exam sessions | P0 | Sessions | Session has name, date, start/end time, status (DRAFT, ALLOCATED, PUBLISHED, ARCHIVED); end > start enforced; name+date unique. |
| R-005 | Subjects | P0 | Sessions | At least 1 subject per session with code, name, duration 1-480 min; code unique within a session. |
| R-006 | Candidate file import with preview | P0 | Import | CSV (UTF-8) and XLSX (first sheet) up to 10 MB / 20,000 rows; preview shows first 50 rows plus total/valid/invalid counts before any data is saved. |
| R-007 | Row validation and error report | P0 | Import | Each invalid row reported with row number, column, rule code, message; downloadable as CSV; 100% of defined validation rules have a test. |
| R-008 | Duplicate detection | P0 | Import | candidate_id unique per session; duplicates within file and against existing candidates detected; existing records never overwritten silently. |
| R-009 | Candidate list | P0 | Import | Searchable/filterable list (subject, group, accessibility flag, allocation status), page size <= 100, p95 <= 500 ms at 5,000 candidates. |
| R-010 | Atomic import commit | P0 | Import | Commit is all-or-nothing; after an injected mid-commit failure, 0 rows persisted and retry succeeds. |
| R-011 | Room management | P0 | Rooms | Room has name, building, grid rows x columns; total capacity = rows x columns (1-1,000); name unique per building; room used by a published plan cannot be deleted. |
| R-012 | Seat maps | P0 | Rooms | Grid up to 50x50; seat states USABLE, BLOCKED, RESERVED, ACCESSIBLE; usable count (ACCESSIBLE counts, BLOCKED/RESERVED do not) derived and displayed; persisted. |
| R-013 | Stale-state handling | P0 | Allocation | Any change to candidates, seat maps, rules, eligibility or availability after an allocation/roster marks it STALE in the same transaction; STALE cannot be published; published plans are unchanged. |
| R-014 | Subject-room eligibility and groups | P0 | Allocation | Coordinator maps subjects to eligible rooms; candidate group attribute available to rules; subject with 0 eligible rooms is a blocking config error before run. |
| R-015 | Separation rules | P0 | Allocation | Rule types SAME_GROUP, SAME_SUBJECT, CANDIDATE_PAIR; radius integer 1-3 (8-neighbour Chebyshev, default 1); each rule marked HARD or SOFT. |
| R-016 | Soft objectives and weights | P0 | Allocation | Objectives: spread group/subject, balance room occupancy, minimise unused capacity, accessible-seat preference, invigilator balance; integer weights 0-100; documented defaults. |
| R-017 | Deterministic allocation | P0 | Engine | Same input snapshot hash + same engine version gives byte-identical output (same output hash) across 100 repeated runs and on 2 CI machines; independent of candidate import row order. |
| R-018 | Hard-constraint enforcement | P0 | Engine | 0 violations of: single assignment per session, usable seat, single occupant, capacity/blocked honored, subject/session relevance, HARD separation, in 100% of generated plans (property tests >= 1,000 random cases). |
| R-019 | Independent validator | P0 | Engine | Validator is a separate module with no dependency on allocation internals; flags 100% of injected violations (one test per hard rule); result stored with the plan. |
| R-020 | Infeasibility report | P0 | Engine | If hard constraints cannot be met, no plan is persisted as valid; report states cause category, shortfall counts per subject/room and the blocking rules. |
| R-021 | Warnings and soft scoring | P0 | Engine | Every soft-constraint miss listed with type, entities and severity; per-objective and total score shown on S-09 and persisted. |
| R-022 | Allocation preview | P0 | Engine | Preview never publishes; completes <= 30 s for 5,000 candidates/100 rooms and <= 120 s for 20,000/400 (OPQ-15); run status visible. |
| R-023 | Concurrency control | P0 | Engine | At most 1 allocation or publish operation per session at a time; conflict returns 409; stale input snapshot rejected with 409; tested with 2 concurrent clients. |
| R-024 | Invigilator availability | P0 | Roster | Availability windows (date, start, end) per invigilator; overlapping own windows rejected; shown on S-10; invigilator edits only own. |
| R-025 | Roster generation | P0 | Roster | Deterministic; each occupied room gets >= ceil(occupied/40) invigilators (min 1, OPQ-05); 0 double-booked, overlapping or out-of-availability assignments; shortfall report when impossible. |
| R-026 | Workload balance | P0 | Roster | Max 3 duties per invigilator per day (OPQ-03); duty count spread (max-min) <= 1 when feasible; shown on S-11. |
| R-027 | Versioned immutable publish | P0 | Publish | Publish creates version N (monotonic from 1) as an immutable snapshot with hash; UPDATE/DELETE on published rows rejected at API and DB level; edit creates draft N+1. |
| R-028 | Atomic publish | P0 | Publish | Publish is one transaction; after an injected failure the previous ACTIVE version is intact and 0 partial rows exist. |
| R-029 | Publish gating | P0 | Publish | Publish rejected unless validator = PASS, plan not STALE, 100% in-scope candidates seated, roster complete with 0 hard conflicts; rejection lists reason codes. |
| R-030 | Version history | P0 | Publish | All versions listed with number, status (ACTIVE/SUPERSEDED), author, timestamp, hash, validator result; superseded versions viewable read-only and never deleted. |
| R-031 | PDF exports | P0 | Exports | Four PDFs: seating chart, candidate list, room summary, invigilator roster; server-side; <= 30 s each at default dataset; DRAFT watermark for unpublished. |
| R-032 | CSV exports | P0 | Exports | CSV UTF-8 for allocation, candidate list, roster; cells starting with = + - @ neutralised; row counts equal DB. |
| R-033 | Export consistency | P0 | Exports | 100% of values in exports equal persisted values for the same version; each export carries session, version number, plan hash, generation timestamp. |
| R-034 | Audit log | P0 | Audit | Every state-changing action writes actor, role, action, entity, time, requestId, before/after summary; append-only enforced at DB level; 0 mutating endpoints without audit test. |
| R-035 | Audit viewer | P0 | Audit | S-15 filters by actor/date/action/entity; read access Administrator and Viewer/Auditor only; CSV export; page of 100 entries <= 2 s at 100,000 entries. |
| R-036 | Role-scoped read-only views | P0 | Access | Invigilator sees only own duties/rooms; Viewer/Auditor sees only published plans read-only; cross-user access attempts return 403/404. |
| R-037 | Dashboard | P0 | Access | S-02 shows per-session pipeline status (candidates, rooms, allocation, roster, publish) and loads <= 2 s. |
| R-038 | Settings and policy defaults | P0 | Access | S-16: Administrator edits institution policy defaults (OPQ values); changes apply to new runs only and are audited. |
| R-039 | PostgreSQL persistence and migrations | P0 | Platform | All state in PostgreSQL; forward migrations apply on an empty DB with 0 errors and are not re-applied; restart loses no data; seeds are dev/test only. |
| R-040 | CI and setup documentation | P0 | Platform | CI runs lint, build, unit, integration, E2E on every PR and blocks merge on failure; fresh clone to running app via one documented command in <= 15 min. |
| R-041 | Performance | P0 | NFR | At 5,000 candidates: p95 read <= 500 ms, p95 write <= 1 s; list endpoints paginated. |
| R-042 | Security baseline | P0 | NFR | Passwords hashed (Argon2id or bcrypt); no secrets in repo; input validated; login rate-limited; parameterised queries; XLSX parsing hardened; 0 open Critical/High findings at release. |
| R-043 | Accessibility and usability | P0 | NFR | S-01..S-13 keyboard-operable; automated WCAG 2.1 AA scan with 0 critical issues; seat map has a text alternative (OPQ-19). |
| R-044 | Test strategy | P0 | NFR | Unit, integration, E2E and property tests exist; each R-### has >= 1 T-###; E2E covers the full journey on a persistent DB. |
| R-045 | No placeholders in required workflows | P0 | NFR | 0 TODO/stub/mock/coming-soon items in P0 workflows at release, verified by QA scan. |
| R-046 | Data retention | P1 | NFR | Default: candidate PII 12 months after session archive, audit log 36 months (OPQ-06); deletion job criteria TBD at P1 planning. |
| R-047 | Configurable constraint profiles | P1 | P1 | Criteria TBD at P1 planning (policy not yet approved). |
| R-048 | Bulk edits | P1 | P1 | Criteria TBD at P1 planning. |
| R-049 | Analytics | P1 | P1 | Criteria TBD at P1 planning. |
| R-050 | Email notifications | P1 | P1 | Criteria TBD at P1 planning. |
| R-051 | Multi-tenant management | P1 | P1 | Criteria TBD at P1 planning; P0 is single-tenant (A-05). |
| R-052 | Export branding | P1 | P1 | Criteria TBD at P1 planning. |
| R-053 | Version diff / compare | P1 | P1 | Criteria TBD at P1 planning. |
| R-054 | Online exam delivery / proctoring | non-goal | Non-goal | Out of scope unless owner approves. |
| R-055 | Grading | non-goal | Non-goal | Out of scope unless owner approves. |
| R-056 | Payments | non-goal | Non-goal | Out of scope unless owner approves. |
| R-057 | Non-deterministic / AI-generated seating | non-goal | Non-goal | Out of scope unless owner approves. |

## 8. Product-level acceptance
1. Full journey completes on a persistent PostgreSQL database.
2. Every allocation passes the independent validator (R-019).
3. Same snapshot and engine version give identical output (R-017).
4. Published plans are immutable snapshots; editing creates a new version (R-027).
5. PDFs and CSVs match persisted data (R-033).
6. Role restrictions are tested (R-002, R-036).
7. No placeholders in required workflows (R-045).

## 9. Related documents
USER_STORIES.md, ACCEPTANCE_CRITERIA.md, MVP_SCOPE_AND_MILESTONES.md, OPEN_POLICY_QUESTIONS.md, RISK_REGISTER.md, DECISION_LOG.md, GLOSSARY.md, TRACEABILITY_MATRIX.md.

## 10. Status
No requirement is marked done. Nothing here has been implemented or tested; evidence is produced by later roles.
