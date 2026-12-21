# SeatForge - Determinism and Versioning Model
Version 1.0 | Requirements: R-017, R-018, R-019, R-020, R-023, R-027, R-028, R-029, R-030, R-033 | ADR-007, ADR-008, ADR-009

## 1. Terms
| Term | Meaning |
|---|---|
| Input snapshot | The complete, frozen input of one engine run, built by the API from the database inside one read transaction |
| snapshotHash | SHA-256 of the canonical JSON of the snapshot (64 lowercase hex) |
| engine_version | Semver string of `packages/allocation-engine` (covers allocator, validator, roster) |
| outputHash | SHA-256 of the canonical JSON of the engine output |
| planHash | SHA-256 of the canonical JSON of the published manifest (section 6) |
| Run | One persisted engine execution: snapshot, hashes, engine_version, output, diagnostics |
| Version | A published, immutable plan snapshot numbered 1, 2, 3 ... per session |

## 2. Canonicalisation
1. Values allowed: object, array, string, integer, boolean, null. **No floating point.** Weights and scores are integers; scores are scaled by 1,000 where fractions are needed.
2. Strings are Unicode NFC. Timestamps are ISO 8601 UTC with `Z` and no fractional seconds.
3. Objects: keys sorted by UTF-16 code unit order (RFC 8785); no insignificant whitespace; UTF-8 output.
4. Arrays that represent sets are sorted before hashing by the business key given in section 3. Arrays that represent sequences keep their order.
5. Absent optional fields are written as `null`, never omitted.
6. The snapshot contains no database insertion order, no created/updated timestamps, no run ids, no user ids except where a rule needs them, and no secrets.

## 3. Snapshot contents (allocation)
| Block | Fields | Sort key |
|---|---|---|
| schemaVersion | integer, currently 1 | - |
| session | id, startsAt, endsAt | - |
| policy | separationRadius, seatsPerInvigilator, maxDutiesPerDay, minDutyGapMinutes, occupancyBalanceTolerancePct (values in force when the run was requested) | - |
| subjects | code, durationMinutes | code |
| candidates | candidateId, subjectCode, group, accessibilityNeeds (name, email are excluded) | candidateId |
| rooms | id, name, rows, columns, non-USABLE seats (row, column, state) | id, seats by row then column |
| config.subjectRooms | subjectCode, roomIds (sorted) | subjectCode |
| config.rules | id, type, severity, radius, candidateIdA, candidateIdB | id |
| config.weights | six integer weights | fixed key set |
Roster snapshot adds: allocation `outputHash`, per-room occupied counts, invigilators (userId, availability windows), existing duties of those invigilators in other sessions that overlap in time, and policy limits. Both snapshots are stored as JSONB in the run row.

Candidate import order, user names, emails and database ids of candidates never enter the snapshot, which makes the output independent of import row order (PM D-010).

## 4. Engine contract (summary; types owned by Role 06)
`allocate(snapshot) -> { status: SUCCEEDED | INFEASIBLE, assignments?, warnings, scores, infeasibility? }`. Pure function: same input bytes -> same output bytes.
Forbidden inside the engine package (enforced by lint rule and a test that runs the engine with `Date`, `Math.random` and `process` stubbed to throw): wall-clock time, randomness, IO, network, environment, locale-sensitive comparison (`localeCompare`, `Intl`), floating point, iteration over unordered `Set`/`Map` without sorting, dependence on object key order.
Ordering: all tie-breaks use code-point comparison of business keys (candidateId, subject code, room id, row, column).

**Seed policy:** the engine uses no randomness by default. If Role 06 needs pseudo-random tie-breaking it must use a documented PRNG seeded with the first 64 bits of `snapshotHash`; the seed is derived, never chosen at run time, and never from the clock. The seed rule is recorded in the run (`seedPolicy: "snapshotHash-prefix-64"` or `"none"`).

## 5. Run persistence
One run is stored in one transaction by the worker after the engine returns:
1. `allocation_runs` row: id, session_id, status, config_version, input_revision, snapshot (JSONB), snapshot_hash, engine_version, output (JSONB, assignments in canonical order), output_hash, validation_result, violations, scores, infeasibility, failure, timestamps, requested_by.
2. `allocation_assignments` and `allocation_warnings` rows derived from the output (query convenience; the JSONB output is authoritative).
3. Session lease released; session status set to ALLOCATED when SUCCEEDED.
An INFEASIBLE run stores snapshot, hashes and infeasibility report but **no assignments** (R-020). A FAILED run stores the failure code and no output. The validator runs on every SUCCEEDED result inside the worker before the transaction; a FAIL result is stored and blocks publish (R-019, R-029).

## 6. Staleness
`exam_sessions` carries `allocation_input_revision` and `roster_input_revision`, incremented **in the same transaction** as any change to candidates, subjects, rooms/seat maps used by the session, configuration, policy defaults copied into the config, or availability windows overlapping the session. A room or seat-map change increments the revision of every non-archived session whose configuration references that room. A run records the revision it was built from; `stale = (run.input_revision != session.revision)` is computed on read. Published versions are never affected.

## 7. Publish procedure (single transaction, session lease PUBLISH)
1. Authenticate, role check, idempotency lookup. Acquire lease (409 PUBLISH_IN_PROGRESS / ALLOCATION_IN_PROGRESS otherwise).
2. `SELECT ... FOR UPDATE` on the session row.
3. Load the named allocation run and roster run; both must be SUCCEEDED and not stale, else 409 PUBLISH_BLOCKED (reason codes PLAN_STALE, ROSTER_STALE, NO_ROSTER).
4. **Recompute** the allocation snapshot from live data and compare its hash with `run.snapshot_hash`; mismatch -> 409 STALE_SNAPSHOT.
5. Re-run `validateAllocation` and `validateRoster` on the stored outputs (independent of the earlier result); FAIL -> PUBLISH_BLOCKED (VALIDATOR_FAIL).
6. Gate: every in-scope candidate seated (UNSEATED_CANDIDATES), roster has no hard conflict (ROSTER_CONFLICT) and no shortfall (ROSTER_SHORTFALL) (OPQ-14). All failing reasons are returned together in `details`.
7. Allocate `version_number = max + 1` (or the open draft number).
8. Insert `plan_versions` (status ACTIVE, hashes, engine_version, validator result, publisher, notes), copies of assignments, duties and the seat maps and room attributes used (`plan_version_*`), so later room edits cannot change history.
9. Mark the previous ACTIVE version SUPERSEDED; clear the draft; set session status PUBLISHED and revisions baseline.
10. Insert the audit entry. Commit. Release lease. Store the idempotent response.
Any failure rolls back everything: the previous ACTIVE version remains and no partial rows exist (R-028). The API returns 500 PUBLISH_FAILED with the requestId; a retry with the same Idempotency-Key re-executes because failed attempts are not stored as completed.

## 8. Manifest and planHash
`manifest = { sessionId, snapshotHash, allocationOutputHash, rosterOutputHash, engineVersion, validatorVersion, policyHash }`; `planHash = SHA-256(canonical(manifest))`. The version number, publisher and timestamp are **excluded**, so the hash identifies content; they are stored beside it. Exports carry `planHash` and the version number.

## 9. Immutability enforcement (defence in depth)
1. The API has no operation that updates or deletes a published version.
2. The application database role has INSERT and SELECT only on `plan_versions` and `plan_version_*` (the only permitted UPDATE is the status change ACTIVE -> SUPERSEDED, done through a SECURITY DEFINER function that touches nothing else).
3. Triggers raise on UPDATE/DELETE/TRUNCATE for these tables except that function.
4. A nightly integrity job recomputes planHash of every ACTIVE and SUPERSEDED version from stored rows and alerts on mismatch.
Role 04 implements 2 and 3; Role 09 tests all four.

## 10. Draft versions
`startDraftVersion` (allowed when an ACTIVE version exists and no draft is open) copies the ACTIVE snapshot back into working tables (candidates, config, seat-map references) and records `session_drafts(draft_number = N+1, based_on = N)`. The ACTIVE version N stays authoritative for all read roles until N+1 is published. `discardDraftVersion` deletes the draft and restores working data from N.

## 11. Exports
Exports of a published version are generated from the stored `plan_version_*` rows, never from live tables. PDF metadata dates equal `publishedAt`, fonts are embedded, and object ids are assigned in a fixed order, so repeated downloads are byte-identical; the SHA-256 is stored in `export_artifacts` and returned as `X-Export-Checksum`. Draft exports carry a DRAFT watermark and no planHash.

## 12. Worked example (computed by the generator, reproducible)
Canonical snapshot (candidates listed in the opposite order in the input produce the same string because `candidates` is sorted by `candidateId`):
```
{"candidates":[{"accessibilityNeeds":true,"candidateId":"CAN-0001","group":"B1","subjectCode":"MATH101"},{"accessibilityNeeds":false,"candidateId":"CAN-0002","group":null,"subjectCode":"MATH101"}],"config":{"rules":[],"subjectRooms":[{"rooms":["22222222-2222-4222-8222-222222222222"],"subject":"MATH101"}],"weights":{"spreadGroup":50}},"rooms":[{"columns":2,"id":"22222222-2222-4222-8222-222222222222","rows":1,"seats":[]}],"schemaVersion":1,"session":{"endsAt":"2026-03-14T12:00:00Z","id":"11111111-1111-4111-8111-111111111111","startsAt":"2026-03-14T09:00:00Z"},"subjects":[{"code":"MATH101","durationMinutes":180}]}
```
SHA-256: `e8893c30df30e266c7013084df5f58f523760a218c5ada8d8cbfd2137d734ffc`
Re-ordering the candidates array before sorting yields the identical hash: true.
This vector must be added to the engine package tests (`canonicalize(example) == string` and hash equality).

## 13. Engine version policy
Patch: bug fix with no change of output for any snapshot. Minor: output may change for some snapshots. Major: snapshot schema change. Every change that can alter output requires a version bump and a note in docs/allocation. Published versions keep the engine version that produced them; they are not recomputed.

## 14. Test obligations (for Roles 06, 08)
Same snapshot 100 runs identical `outputHash`; two CI runners identical; shuffled input order identical; property tests (>= 1,000 cases) show 0 hard-rule violations; stubbed `Date`/`Math.random`/`process` do not break the engine; validator detects one injected violation per HardRule; publish atomicity with injected failure; SQL UPDATE/DELETE on published rows rejected.
