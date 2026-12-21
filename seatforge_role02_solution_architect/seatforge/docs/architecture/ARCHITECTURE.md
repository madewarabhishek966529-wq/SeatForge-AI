# SeatForge - Architecture
Version 1.0 | Role 02 Solution Architect | Inputs: docs/product v1.0 (R-001..R-057, US-001..US-029). Policy values are PROPOSED-DEFAULT (OPQ-01..OPQ-19).

## 1. Principles
1. **Contract first:** `openapi.yaml` is the single HTTP contract; the API validates requests against it at runtime (Ajv), `packages/shared-types` is generated from it.
2. **Deterministic core:** allocation and roster engines are pure functions over a canonical snapshot (ADR-007, ADR-009). Anything that touches time, IO or randomness lives outside them.
3. **Immutable publication:** published versions are copied snapshots protected by privileges and triggers; edits create a new version.
4. **One stack, one database:** a modular monolith on Node/TypeScript with PostgreSQL as the only stateful component (queue, locks, sessions and rate limits included). No Redis, no message broker.
5. **Safe by default:** server-side sessions, CSRF tokens, role + scope checks on every operation, audit on every mutation.

## 2. Stack (one choice per layer; each has an ADR)
| Layer | Choice | ADR |
|---|---|---|
| Frontend | React 18 + TypeScript 5 + Vite, React Router, TanStack Query, react-hook-form, Radix UI primitives + Tailwind CSS | ADR-001 |
| Backend | Node.js 22 LTS, TypeScript 5, NestJS 10 (Fastify adapter), REST, Ajv validation from openapi.yaml, Kysely + pg | ADR-002 |
| Database | PostgreSQL 16, forward-only SQL migrations with node-pg-migrate, jobs queue via `FOR UPDATE SKIP LOCKED` | ADR-003 |
| Tenancy | Single institution, every tenant-owned table carries `institution_id` | ADR-004 |
| Auth | Local email + password (Argon2id), server-side sessions in PostgreSQL, HttpOnly cookie, CSRF token header | ADR-005 |
| PDF | PDFKit with bundled Noto Sans fonts, server-side | ADR-006 |
| Engines | `packages/allocation-engine`: pure TypeScript, run in `worker_threads` | ADR-007 |
| Concurrency | Row `version` + If-Match, Idempotency-Key, per-session operation lease | ADR-008 |
| Determinism | RFC 8785 canonical JSON + SHA-256, integer arithmetic only | ADR-009 |
| Test / CI / deploy | Vitest, Supertest + Testcontainers, Playwright, fast-check, GitHub Actions, Docker Compose | ADR-010 |
| Import parsing | csv-parse, ExcelJS with archive pre-checks, busboy limits | ADR-011 |

## 3. System shape
Browser SPA (static files) -> reverse proxy (TLS) -> API process (NestJS) -> PostgreSQL. A worker process (same image, different command) claims jobs from PostgreSQL and executes engine runs in worker threads. Diagrams: `C4.md`; trust boundaries: `DATAFLOW_TRUST_BOUNDARIES.md`; topology: `DEPLOYMENT_TOPOLOGY.md`.

## 4. Modules
Each module is a NestJS module under `apps/api/src/<module>`. A module may call another only through its exported service interface; no module reads another module's tables directly except `audit` (write-only through `AuditService`) and `platform`.
| Module | Responsibilities | Persistence (indicative; Role 04 owns DDL) | Implementer |
|---|---|---|---|
| auth | Login, logout, session store, lockout, password change, RBAC and scope guards, CSRF | user_sessions, login_attempts | 05 |
| users | User directory, roles, invigilator list, institution settings and policy defaults | users, institution_settings | 05 |
| exam-sessions | Sessions, subjects, pipeline status, dashboard, revision counters | exam_sessions, subjects | 05 |
| candidates-import | Upload parsing, staging, validation, duplicate detection, atomic commit, candidate CRUD | candidate_imports, candidate_import_rows, candidates | 05 |
| rooms-seats | Rooms, seat maps, usable counts, stale propagation | rooms, seat_overrides | 05 |
| allocation | Configuration, snapshot builder, job orchestration, persistence of runs, warnings, infeasibility | allocation_configs, allocation_runs, allocation_assignments, allocation_warnings, jobs | 05 (engine: 06) |
| roster | Availability, roster snapshot builder, run orchestration, manual duty edits | availability_windows, roster_runs, roster_duties | 05 (engine: 06) |
| publishing | Gate checks, immutable versions, drafts, history, room plans, my duties | plan_versions, plan_version_assignments, plan_version_duties, plan_version_rooms, session_drafts | 05 |
| exports | PDF and CSV generation from persisted version data, checksum cache | export_artifacts | 05 |
| audit | Append-only audit writer and query | audit_entries | 05 |
| platform | Config, logging, request ids, error envelope, Ajv validation, idempotency, operation lease, job runner, health | idempotency_keys, jobs | 05 |

`packages/allocation-engine` (Role 06) exposes `allocate`, `validateAllocation`, `generateRoster`, `validateRoster` as pure functions. The API depends on it; it depends on nothing but `packages/shared-types` enums.

Dependency rule: `web -> shared-types`; `api -> shared-types, allocation-engine`; `allocation-engine -> (none)`; `db` scripts independent. No cycles.

## 5. API conventions
- Base path `/api/v1`; JSON UTF-8; timestamps ISO 8601 UTC; ids UUID except business keys (`candidateId`, subject `code`).
- **Error envelope:** `{ "error": { "code", "message", "details": [], "requestId" } }`; `requestId` is echoed in header `X-Request-Id` and logged. Codes are listed in section 11 and in `ErrorCode`.
- **Pagination:** `page` (1-based, default 1), `pageSize` (1-100, default 50), response `{ items, page, pageSize, total }`. **Sorting:** `sort=field:asc|desc` (whitelisted fields per endpoint, stable tie-break on id). **Filtering:** documented query parameters per operation.
- **Optimistic concurrency:** every versioned resource has an integer `version`. GET returns `ETag: W/"<version>"`; PUT/PATCH/DELETE and state transitions require `If-Match`. Missing header -> 428 `PRECONDITION_REQUIRED`; stale -> 409 `VERSION_CONFLICT`.
- **Idempotency:** `commitCandidateImport`, `startAllocationRun`, `startRosterRun`, `publishPlan` require `Idempotency-Key` (UUID). The server stores key + request hash + response for 24 h; replay returns the stored response; same key with a different body -> 422 `IDEMPOTENCY_KEY_REUSED`.
- **Async runs:** `startAllocationRun` and `startRosterRun` return 202 with a run in status QUEUED; clients poll `getAllocationRun` / `getRosterRun` (suggested 1 s, back-off to 5 s). Terminal states: SUCCEEDED, INFEASIBLE, FAILED, CANCELLED.
- **Uploads:** `multipart/form-data`, one `file` part, <= 10 MB, <= 20,000 rows, extensions .csv/.xlsx plus content sniffing (ADR-011).
- **Exports:** synchronous streaming responses with `X-Plan-Hash` and `X-Export-Checksum`.
- **CSRF and cookies:** see ADR-005. Non-GET calls need `X-CSRF-Token`.
- **Locking and stale rules:** see ADR-008 and DETERMINISM_AND_VERSIONING.md.
- **Published/draft rule:** when a session has an ACTIVE version and no draft, working-data mutations return 409 `SESSION_PUBLISHED_LOCKED` (candidate edits/deletes return `CANDIDATE_PUBLISHED`); `startDraftVersion` opens draft N+1 by copying the ACTIVE snapshot into working data.
- **Audit:** operations with `x-audit-action` write an audit entry in the same transaction as the change; if the audit insert fails the change fails.

## 6. State machines
- **Session:** DRAFT -> ALLOCATED (a run SUCCEEDED) -> PUBLISHED; any -> ARCHIVED (terminal). While PUBLISHED, a draft may be open (`draftVersionNumber`).
- **Import:** PREVIEW_READY -> COMMITTING -> COMMITTED | FAILED; PREVIEW_READY -> CANCELLED | EXPIRED.
- **Run (allocation and roster):** QUEUED -> RUNNING -> SUCCEEDED | INFEASIBLE | FAILED; QUEUED/RUNNING -> CANCELLED. `stale` is computed (run input revision != session revision), never stored.
- **Version:** ACTIVE -> SUPERSEDED (when the next version is published). No other transitions; no delete.

## 7. Request lifecycle
requestId assigned -> authentication (session lookup, idle check) -> must-change-password gate -> CSRF -> role guard (`x-roles`) -> Ajv schema validation -> handler (scope guard, business rules) -> single DB transaction (change + audit) -> response mapped to envelope. Unhandled exceptions become 500 `INTERNAL_ERROR` with no internal detail.

## 8. Feature to component to persistence (all P0)
| Requirement | Module / component | Persistence strategy | Operations |
|---|---|---|---|
| R-001 | auth | Server-side session rows (user_sessions) and login_attempts counters | login, logout, getCurrentUser, changePassword |
| R-002 | auth (RBAC guard) | Role in users row; permission table compiled from openapi x-roles; no DB table | getCurrentUser |
| R-003 | users | users | listUsers, createUser, getUser, updateUser, deactivateUser, reactivateUser |
| R-004 | exam-sessions | exam_sessions | createSession, listSessions, getSession, updateSession, archiveSession |
| R-005 | exam-sessions | subjects | listSubjects, createSubject, updateSubject, deleteSubject |
| R-006 | candidates-import | candidate_imports + staged rows; upload held in DB/temp store until commit or expiry (24 h) | createCandidateImport, getCandidateImport |
| R-007 | candidates-import | candidate_import_rows (errors as rows) | listCandidateImportErrors, downloadCandidateImportErrorReport |
| R-008 | candidates-import | Unique (session_id, candidate_id) constraint + in-file detection at staging | createCandidateImport, createCandidate |
| R-009 | candidates-import | candidates with indexes on (session_id, candidate_id), subject, group | listCandidates, getCandidate, updateCandidate, deleteCandidate |
| R-010 | candidates-import | Single DB transaction on commit; idempotency_keys | commitCandidateImport, cancelCandidateImport |
| R-011 | rooms-seats | rooms | listRooms, createRoom, getRoom, updateRoom, deleteRoom |
| R-012 | rooms-seats | seat_overrides (non-USABLE seats only) + rooms.seat_map_version | getSeatMap, putSeatMap |
| R-013 | exam-sessions + allocation | Revision counters on exam_sessions (allocation_input_revision, roster_input_revision) bumped in the mutating transaction; STALE is computed by comparing run revision | updateCandidate, putSeatMap, putAllocationConfig, createAvailabilityWindow |
| R-014 | allocation | allocation_configs (subject_rooms jsonb) | getAllocationConfig, putAllocationConfig, validateAllocationConfig |
| R-015 | allocation | allocation_configs (rules jsonb) | putAllocationConfig |
| R-016 | allocation | allocation_configs (weights jsonb) | putAllocationConfig |
| R-017 | allocation + allocation-engine package | allocation_runs (snapshot, hashes, engine_version, output) | startAllocationRun, getAllocationRun |
| R-018 | allocation-engine package | Enforced in engine; verified by validator; persisted outcome | startAllocationRun |
| R-019 | allocation-engine package (validator) | allocation_runs.validation_result + violations | getAllocationRunValidation |
| R-020 | allocation | allocation_runs.infeasibility jsonb; no assignments written | getAllocationRun |
| R-021 | allocation | allocation_warnings, allocation_runs.scores | listAllocationRunWarnings, getAllocationRun |
| R-022 | allocation + job runner | jobs table (SKIP LOCKED) and allocation_runs status | startAllocationRun, listAllocationRuns, cancelAllocationRun, listAllocationRunAssignments |
| R-023 | platform (operation lease, idempotency) | exam_sessions.active_operation lease columns; idempotency_keys; row version columns | startAllocationRun, startRosterRun, publishPlan |
| R-024 | roster | availability_windows | listAvailabilityWindows, createAvailabilityWindow, updateAvailabilityWindow, deleteAvailabilityWindow, listInvigilators |
| R-025 | roster + roster engine (Role 06) | roster_runs, roster_duties | startRosterRun, getRosterRun, listRosterRuns, cancelRosterRun, addRosterDuty, removeRosterDuty |
| R-026 | roster | roster_runs.stats jsonb | getRosterRun |
| R-027 | publishing | plan_versions + plan_version_* copies (immutable by privilege and trigger) | publishPlan, startDraftVersion, getDraftVersion, discardDraftVersion |
| R-028 | publishing | One transaction; session lease | publishPlan |
| R-029 | publishing | Gate evaluated in the publish transaction from run rows | publishPlan |
| R-030 | publishing | plan_versions | listPlanVersions, getPlanVersion, listVersionAssignments, getVersionRoster, getVersionRoomPlan |
| R-031 | exports | export_artifacts (checksum cache) generated by PDFKit | downloadVersionExport, downloadDraftExport |
| R-032 | exports | Streamed from persisted rows; export_artifacts checksum | downloadVersionExport, downloadDraftExport |
| R-033 | exports | Single read transaction over the version snapshot; plan hash in headers | downloadVersionExport |
| R-034 | audit | audit_entries (INSERT-only role; trigger blocks UPDATE/DELETE) | listAuditEntries |
| R-035 | audit | audit_entries with indexes on time, actor, action, entity | listAuditEntries, exportAuditEntries |
| R-036 | auth (scope guard) + publishing | Query scoping by caller id and published status | listMyDuties, getVersionRoomPlan, listPlanVersions |
| R-037 | exam-sessions | Aggregate queries over existing tables; no new table | getDashboard, getSessionPipeline |
| R-038 | users (settings) | institution_settings (jsonb policy) | getInstitutionSettings, updateInstitutionSettings |
| R-039 | platform | PostgreSQL 16; forward-only migrations (node-pg-migrate) | getHealth |
| R-040 | devops (Role 10) | GitHub Actions; docker compose | getHealth |
| R-041 | platform | Indexes, pagination, async jobs (see NFR_BENCHMARKS.md) | listCandidates |
| R-042 | platform + auth | Argon2id hashes in users; Ajv validation; helmet; rate limiter store in PostgreSQL | login, createCandidateImport |
| R-043 | web (Role 07) | Not applicable (client concern) | - |
| R-044 | tests (Roles 08, 09) | Not applicable | - |
| R-045 | all | Not applicable | - |

P1 requirements (R-046..R-053) and non-goals (R-054..R-057) have no architecture in v1.0. Extension points: `institution_id` on all tables (R-051), `x-audit-action` and `policy` jsonb (R-047), exports module (R-052).

## 9. Quality attributes
Numeric targets and measurement method: `NFR_BENCHMARKS.md`. Observability, backup, migration and deployment: `DEPLOYMENT_TOPOLOGY.md`.

## 10. Security model summary
Server-side sessions revoked on deactivation (<= 60 s requirement is met immediately); Argon2id (memory 19 MiB, 2 iterations, parallelism 1 as starting parameters, tuned by Role 09); Ajv validation of every request; parameterised queries only; CSV formula neutralisation; XLSX hardening (ADR-011); helmet headers and strict CSP on the SPA; rate limiting (login 10/min/IP and account lockout, API 300/min/user); secrets from environment only. Threat inputs: `DATAFLOW_TRUST_BOUNDARIES.md`. Final sign-off belongs to Role 09.

## 11. Error codes
| Code | HTTP | Meaning |
|---|---|---|
| AUTH_REQUIRED | 401 | No valid session cookie |
| AUTH_SESSION_EXPIRED | 401 | Session idle > 30 min or revoked |
| AUTH_INVALID_CREDENTIALS | 401 | Wrong email or password (identical for unknown email) |
| AUTH_ACCOUNT_LOCKED | 423 | 5 failures in 15 min; locked 15 min |
| AUTH_ACCOUNT_DISABLED | 403 | Account deactivated |
| AUTH_PASSWORD_POLICY | 422 | Password shorter than 12 characters or equals current |
| AUTH_PASSWORD_CHANGE_REQUIRED | 403 | mustChangePassword is true; only changePassword, getCurrentUser, logout allowed |
| CSRF_TOKEN_INVALID | 403 | Missing or wrong X-CSRF-Token on a state-changing call |
| FORBIDDEN | 403 | Role lacks permission or record is out of scope |
| NOT_FOUND | 404 | Resource missing or hidden from this role |
| VALIDATION_FAILED | 422 | Request body or query failed schema or business validation |
| VERSION_CONFLICT | 409 | If-Match version is stale |
| PRECONDITION_REQUIRED | 428 | If-Match header missing |
| IDEMPOTENCY_KEY_REQUIRED | 400 | Idempotency-Key header missing |
| IDEMPOTENCY_KEY_REUSED | 422 | Idempotency-Key reused with a different request |
| RATE_LIMITED | 429 | Too many requests |
| INTERNAL_ERROR | 500 | Unexpected server error |
| USER_EMAIL_EXISTS | 409 | Email already registered |
| LAST_ADMIN | 409 | Would remove the last active Administrator |
| SESSION_DUPLICATE | 409 | Same name and date already exists |
| SESSION_ARCHIVED | 409 | Session is ARCHIVED and read-only |
| SESSION_PUBLISHED_LOCKED | 409 | Session has an ACTIVE version and no open draft; start a draft first |
| SUBJECT_CODE_EXISTS | 409 | Subject code already used in the session |
| SUBJECT_IN_USE | 409 | Subject has candidates or config references |
| IMPORT_EMPTY | 422 | File is empty or header-only |
| IMPORT_MALFORMED | 422 | Missing headers, bad encoding, corrupt or unsupported file |
| IMPORT_TOO_LARGE | 413 | File over 10 MB or 20,000 rows |
| IMPORT_NOT_COMMITTABLE | 409 | Import already committed, cancelled, expired or has 0 valid rows |
| IMPORT_COMMIT_FAILED | 500 | Commit transaction failed; nothing persisted |
| CANDIDATE_ID_EXISTS | 409 | candidateId already exists in the session |
| CANDIDATE_PUBLISHED | 409 | Candidate is part of an ACTIVE version; start a draft |
| ROOM_DUPLICATE | 409 | Room name already used in that building |
| ROOM_IN_USE | 409 | Room is referenced by a published plan or active config |
| CONFIG_NO_ELIGIBLE_ROOM | 422 | A subject with candidates has no eligible room |
| CONFIG_INVALID | 422 | Configuration has other blocking issues |
| ALLOCATION_IN_PROGRESS | 409 | Another allocation or roster operation holds the session lease |
| PUBLISH_IN_PROGRESS | 409 | A publish holds the session lease |
| STALE_SNAPSHOT | 409 | Inputs changed since the run; run again |
| RUN_NOT_USABLE | 409 | Run is not SUCCEEDED or is STALE |
| RUN_NOT_CANCELLABLE | 409 | Run already finished |
| AVAILABILITY_OVERLAP | 422 | Window overlaps another window of the same person |
| ROSTER_PREREQUISITE_MISSING | 409 | No usable allocation run for the roster |
| ROSTER_CONFLICT | 409 | Duty would double-book, overlap, or exceed availability or limits |
| PUBLISH_BLOCKED | 409 | Publish gate failed; details list PublishBlockReason codes |
| PUBLISH_FAILED | 500 | Publish transaction failed; previous version unchanged |
| DRAFT_EXISTS | 409 | A draft is already open |
| NO_DRAFT | 409 | No open draft |
| EXPORT_FORMAT_UNSUPPORTED | 422 | Export type does not offer that format |
| EXPORT_GENERATION_FAILED | 500 | Export could not be generated |

## 12. Repo layout mapping
Fixed layout from the pack: `apps/api` (05), `apps/web` (07), `packages/shared-types` (02), `packages/allocation-engine` (06), `db/migrations` and `db/seeds` (04), `tests` (08, 09), `infra`, `docker-compose.yml`, `.env.example`, `.github/workflows` (10). Architecture adds no new top-level directories.
