# SeatForge - Acceptance Criteria
Version 1.0. 134 criteria across 29 stories. Format: Given / When / Then.

## US-001 - Log in  (covers R-001)
- **AC-001-1** Given an active user with valid credentials, when they submit S-01, then a token is issued and S-02 is shown within 2 s.
- **AC-001-2** Given an unknown email or a wrong password, when they submit S-01, then 401 AUTH_INVALID_CREDENTIALS with an identical message for both cases.
- **AC-001-3** Given 5 consecutive failures within 15 min, when a 6th attempt is made, even with the right password, then 423 AUTH_ACCOUNT_LOCKED until 15 min have passed and an audit entry exists.
- **AC-001-4** Given a deactivated account, when login or any request is attempted, then it is rejected with AUTH_ACCOUNT_DISABLED and existing sessions are invalid within 60 s.
- **AC-001-5** Given a session idle for 30 min, when any request is made, then 401 AUTH_SESSION_EXPIRED.

## US-002 - Enforce role permissions  (covers R-002, R-036)
- **AC-002-1** Given no token, when any /api/v1 endpoint except login and health is called, then 401 with the error envelope.
- **AC-002-2** Given a role lacking permission, when it calls a restricted endpoint, then 403 FORBIDDEN with the error envelope, requestId, and no data leaked.
- **AC-002-3** Given the permission matrix in PRD section 6, when an automated test calls every endpoint as every role, then outcomes match the matrix in 100% of cases.
- **AC-002-4** Given an Administrator changes a user's role, when that user makes the next request, then the new permissions apply within 60 s.

## US-003 - Manage users and roles  (covers R-003)
- **AC-003-1** Given an Administrator on S-14, when they create a user with unique email and a role, then the user exists, must set a password at first login, and an audit entry is written.
- **AC-003-2** Given an existing email, when a user is created with it, then 409 USER_EMAIL_EXISTS.
- **AC-003-3** Given exactly one active Administrator, when that account is deactivated or demoted, then 409 LAST_ADMIN and nothing changes.
- **AC-003-4** Given a role change or deactivation, when it is saved, then an audit entry records before and after values.

## US-004 - Create exam sessions and subjects  (covers R-004, R-005)
- **AC-004-1** Given valid name, date, start and end, when a session is created on S-03, then status DRAFT and it appears in the list.
- **AC-004-2** Given end time <= start time, when a session is saved, then 422 VALIDATION_FAILED naming the field.
- **AC-004-3** Given a session with the same name and date, when another is created, then 409 SESSION_DUPLICATE.
- **AC-004-4** Given a session, when a subject with a unique code and duration 1-480 min is added, then it is saved; a duplicate code returns 409 and an out-of-range duration returns 422.
- **AC-004-5** Given an ARCHIVED session, when any edit to candidates, rooms config or allocation is attempted, then 409 SESSION_ARCHIVED and nothing changes.

## US-005 - Import candidates (happy path)  (covers R-006, R-009, R-010)
- **AC-005-1** Given a valid CSV of 500 rows, when it is uploaded on S-04, then preview shows the first 50 rows and counts total 500, valid 500, invalid 0, and nothing is persisted yet.
- **AC-005-2** Given a shown preview, when the coordinator confirms, then 500 candidates are saved in one transaction and S-05 lists 500.
- **AC-005-3** Given a valid XLSX, when it is uploaded, then its first sheet is previewed with the same behaviour as CSV.
- **AC-005-4** Given a shown preview, when the coordinator cancels, then 0 candidates persisted and the temporary upload is deleted.

## US-006 - Handle import errors and duplicates  (covers R-006, R-007, R-008, R-010)
- **AC-006-1** Given an empty file or header-only file, when it is uploaded, then 422 IMPORT_EMPTY and 0 rows persisted.
- **AC-006-2** Given a missing required header, unreadable encoding, corrupt XLSX or unsupported type, when it is uploaded, then 422 IMPORT_MALFORMED naming the problem and 0 rows persisted.
- **AC-006-3** Given rows with a missing candidate_id, unknown subject_code or invalid flag, when the file is previewed, then those rows are marked invalid and the error CSV lists row number, column, code and message for every invalid row.
- **AC-006-4** Given the same candidate_id twice in one file, when the file is previewed, then every occurrence is flagged IMPORT_DUPLICATE_IN_FILE and none is imported until fixed (A-03).
- **AC-006-5** Given a candidate_id already in the session, when a file containing it is imported, then the row is flagged IMPORT_DUPLICATE_EXISTING and the stored record is never overwritten.
- **AC-006-6** Given a file over 10 MB or 20,000 rows, when it is uploaded, then IMPORT_TOO_LARGE is returned before row processing.
- **AC-006-7** Given a failure injected during commit, when the coordinator confirms, then 0 rows persisted, an error with requestId is shown and a retry succeeds.
- **AC-006-8** Given a cell value starting with = + - or @, when it is imported and later exported, then it is stored as text and never evaluated.

## US-007 - Browse and correct candidates  (covers R-009, R-013)
- **AC-007-1** Given 5,000 candidates, when the coordinator searches by id or name and filters by subject, group or accessibility flag, then the matching subset is returned, paged at most 100 rows.
- **AC-007-2** Given a candidate before allocation, when the coordinator edits a field, then it is saved and audited.
- **AC-007-3** Given a non-published allocation exists, when a candidate is added, edited or removed, then that allocation becomes STALE.
- **AC-007-4** Given a candidate in a published version, when deletion is attempted, then 409 CANDIDATE_PUBLISHED; changes require a new draft version.

## US-008 - Manage rooms  (covers R-011)
- **AC-008-1** Given valid name, building, rows and columns, when a room is created on S-06, then capacity = rows x columns is shown.
- **AC-008-2** Given a room name already used in that building, when a room is created, then 409 ROOM_DUPLICATE.
- **AC-008-3** Given a room referenced by a published plan, when delete is attempted, then 409 ROOM_IN_USE; an unused room is deleted and audited.
- **AC-008-4** Given rows x columns outside 1-1,000 or a grid over 50x50, when it is saved, then 422 VALIDATION_FAILED.

## US-009 - Edit seat maps  (covers R-012, R-013)
- **AC-009-1** Given a 10x12 room, when 5 seats are marked BLOCKED, 3 RESERVED and 4 ACCESSIBLE, then usable = 120 - 5 - 3 = 112 is displayed and saved.
- **AC-009-2** Given a saved seat map, when the application restarts, then the seat states are unchanged.
- **AC-009-3** Given an allocation preview exists, when a seat is blocked after configuration, then the preview becomes STALE, S-07 and S-09 show the number of affected candidates, and published plans are unchanged.
- **AC-009-4** Given two coordinators editing one seat map, when both save based on the same version, then the second receives 409 VERSION_CONFLICT.
- **AC-009-5** Given S-07, when used with keyboard only, then every seat state can be set and a text summary of counts is available.

## US-010 - Configure allocation and policy  (covers R-014, R-015, R-016, R-038, R-013)
- **AC-010-1** Given subjects and rooms, when the coordinator maps eligible rooms on S-08, then a subject with 0 eligible rooms blocks the run with CONFIG_NO_ELIGIBLE_ROOM.
- **AC-010-2** Given a HARD SAME_SUBJECT rule, when radius 1 is saved; radius 0 or 4 is saved, then 1 is accepted and 0 or 4 returns 422.
- **AC-010-3** Given a CANDIDATE_PAIR rule, when it references an unknown candidate, then 422 VALIDATION_FAILED.
- **AC-010-4** Given untouched soft weights, when S-08 is opened, then documented defaults are shown and weights outside 0-100 are rejected.
- **AC-010-5** Given an existing preview, when any configuration value changes, then the preview becomes STALE.
- **AC-010-6** Given an Administrator on S-16, when policy defaults are changed, then they apply to new configurations only and are audited.

## US-011 - Run allocation preview  (covers R-018, R-022, R-041)
- **AC-011-1** Given a valid configuration with 5,000 candidates and 100 rooms, when the preview runs, then it finishes in <= 30 s with every in-scope candidate seated exactly once.
- **AC-011-2** Given a finished preview, when it is checked by the validator, then no candidate is in two seats, no seat holds two candidates, no blocked or reserved seat is used, and only eligible rooms are used.
- **AC-011-3** Given HARD separation rules, when the preview runs, then no pair within the rule radius violates a rule.
- **AC-011-4** Given a preview, when an Invigilator or Viewer requests it, then 403 and published plans are unchanged.
- **AC-011-5** Given candidates whose subject is outside the session, when the preview runs, then they are excluded and listed in the run report.

## US-012 - Reproducible allocation  (covers R-017)
- **AC-012-1** Given the same input snapshot and engine version, when allocation runs twice, then both outputs and output hashes are identical.
- **AC-012-2** Given any run, when it completes, then snapshot hash, engine version and output hash are stored with it.
- **AC-012-3** Given the same candidates imported in a different row order, when allocation runs, then the output hash is identical.
- **AC-012-4** Given a new engine version, when allocation runs, then the run records the new version and previously published plans keep their original version.

## US-013 - Independent validation  (covers R-019)
- **AC-013-1** Given any preview or publish attempt, when it is processed, then the validator runs and its result is stored.
- **AC-013-2** Given a plan with one injected violation per hard rule, when the validator runs, then it returns FAIL naming the rule and offending entities in every case.
- **AC-013-3** Given a validator FAIL, when the preview is shown, then a FAIL banner appears and Publish is disabled.

## US-014 - Infeasibility report  (covers R-020, R-018)
- **AC-014-1** Given 600 candidates and 560 usable seats, when allocation runs, then INFEASIBLE with shortfall 40 (by subject and room) is reported and no plan is persisted as valid.
- **AC-014-2** Given a HARD separation set that cannot be satisfied, when allocation runs, then the report names the blocking rules.
- **AC-014-3** Given an infeasible run, when the coordinator asks to ignore a hard rule, then the system refuses and offers text suggestions (add rooms, unblock seats, change a rule to SOFT).
- **AC-014-4** Given more accessible-need candidates than accessible seats, when allocation runs, then it remains feasible with a soft warning, not INFEASIBLE.

## US-015 - Review warnings and scores  (covers R-021)
- **AC-015-1** Given a feasible preview, when S-09 is opened, then each soft miss is listed with type, entities and severity.
- **AC-015-2** Given a preview, when scores are shown, then per-objective and total scores are displayed and stored.
- **AC-015-3** Given a candidate with an accessibility need not given an ACCESSIBLE seat, when the preview is reviewed, then a WARN entry names the candidate.
- **AC-015-4** Given a published version, when its metadata is read, then it contains the warnings and scores of the preview it came from.

## US-016 - Safe concurrent operations  (covers R-023)
- **AC-016-1** Given two coordinators, when both start allocation for one session at once, then exactly one runs and the other gets 409 ALLOCATION_IN_PROGRESS.
- **AC-016-2** Given a publish in progress, when allocation is started, then 409 PUBLISH_IN_PROGRESS.
- **AC-016-3** Given a preview whose inputs changed after the run, when publish is attempted, then 409 STALE_SNAPSHOT.
- **AC-016-4** Given a failed allocation run, when it ends in error, then the lock is released and a new run can start.

## US-017 - Enter invigilator availability  (covers R-024, R-013)
- **AC-017-1** Given an invigilator on S-10, when they add a window with date, start and end, then it is saved and shown.
- **AC-017-2** Given overlapping windows for the same person, when one is saved, then 422 AVAILABILITY_OVERLAP.
- **AC-017-3** Given end <= start, when a window is saved, then 422 VALIDATION_FAILED.
- **AC-017-4** Given an invigilator, when they edit another person's availability, then 403; a coordinator can edit anyone's.
- **AC-017-5** Given an existing roster, when availability changes, then the roster becomes STALE.

## US-018 - Generate a conflict-free roster  (covers R-025, R-026)
- **AC-018-1** Given an occupied room with n candidates, when the roster is generated, then it has >= ceil(n/40) invigilators, at least 1.
- **AC-018-2** Given any roster, when it is validated, then 0 invigilators are double-booked, overlapping, or outside their availability.
- **AC-018-3** Given an invigilator with an overlapping duty in another session, when they are considered, then they are excluded; a manual attempt to add such a duty returns 409 ROSTER_CONFLICT.
- **AC-018-4** Given too few available invigilators, when the roster is generated, then a SHORTFALL report lists rooms and counts and no roster is faked.
- **AC-018-5** Given a feasible roster, when duties are counted, then no one exceeds 3 duties per day and max-min duty count <= 1 when feasible.
- **AC-018-6** Given the same inputs, when the roster is generated twice, then roster hashes are identical.

## US-019 - Publish a versioned plan  (covers R-027, R-028, R-029)
- **AC-019-1** Given a PASS preview and a complete roster, when the coordinator publishes on S-12, then version 1 is ACTIVE with a hash, and the session is PUBLISHED.
- **AC-019-2** Given validator FAIL, STALE preview, an unseated candidate, or a roster conflict or shortfall, when publish is attempted, then it is rejected with reason codes and nothing is published.
- **AC-019-3** Given an injected failure mid-publish, when publish is attempted, then PUBLISH_FAILED with requestId, the previous ACTIVE version is intact, 0 partial rows exist and a retry succeeds.
- **AC-019-4** Given a published version, when an API call or direct SQL UPDATE/DELETE targets it, then the operation is rejected.
- **AC-019-5** Given two simultaneous publish requests, when both are sent, then exactly one succeeds.
- **AC-019-6** Given a published version N, when the coordinator edits, then a draft N+1 is created, N stays ACTIVE until N+1 is published, then N is SUPERSEDED.

## US-020 - View version history  (covers R-030)
- **AC-020-1** Given a session with several versions, when S-12 is opened, then each version shows number, status, author, time, hash and validator result.
- **AC-020-2** Given a superseded version, when it is opened, then it is read-only and can be exported.
- **AC-020-3** Given any version, when deletion is attempted, then it is rejected.

## US-021 - Export PDFs  (covers R-031, R-033)
- **AC-021-1** Given a published version, when the four PDFs are generated, then each shows SeatForge, session name, version number, plan hash and generation time.
- **AC-021-2** Given the seating chart PDF, when values are extracted in a test, then 100% of seat cells equal the database.
- **AC-021-3** Given the candidate list PDF, when it is generated, then it is sorted by candidate_id and its row count equals the database.
- **AC-021-4** Given the room summary PDF, when it is generated, then capacity, usable, assigned and per-subject counts match the database.
- **AC-021-5** Given the roster PDF, when it is generated, then every duty (invigilator, room, time) matches the database.
- **AC-021-6** Given a draft version, when a PDF is exported, then it carries a DRAFT watermark and a Viewer cannot access it.
- **AC-021-7** Given the default dataset, when each PDF is generated, then it completes in <= 30 s, paginates large rooms and renders non-Latin names correctly.

## US-022 - Export CSVs  (covers R-032, R-033)
- **AC-022-1** Given a published version, when allocation CSV is exported, then columns are candidate_id, name, subject, room, seat_row, seat_col, version.
- **AC-022-2** Given any CSV export, when it is compared with the database, then row counts and values are equal.
- **AC-022-3** Given a cell beginning with = + - or @, when it is exported, then it is neutralised so spreadsheets do not execute it.
- **AC-022-4** Given values with commas, quotes or newlines, when they are exported, then they are escaped correctly in UTF-8.
- **AC-022-5** Given an Invigilator, when an export other than their own roster is requested, then 403.

## US-023 - Record an audit trail  (covers R-034)
- **AC-023-1** Given any state-changing action, when it succeeds, then an entry with actor, role, action, entity, time, requestId and before/after summary exists.
- **AC-023-2** Given the audit table, when UPDATE or DELETE is attempted via API or SQL, then it is rejected.
- **AC-023-3** Given a failed login or a 403 on a privileged action, when it occurs, then a security entry is written.
- **AC-023-4** Given the audit write fails, when a mutating action runs, then the action fails and no unaudited change is committed.

## US-024 - Browse the audit log  (covers R-035)
- **AC-024-1** Given S-15, when filters actor, date range, action and entity are applied, then only matching entries are returned, 100 per page.
- **AC-024-2** Given an Exam Coordinator or Invigilator, when S-15 or the audit API is requested, then 403.
- **AC-024-3** Given a filtered result, when export is requested, then a CSV of the same entries is returned.
- **AC-024-4** Given 100,000 entries, when a page is requested, then it responds in <= 2 s.

## US-025 - Role-scoped read-only views  (covers R-036)
- **AC-025-1** Given an Invigilator, when they open their duties, then they see only their own published duties and rooms.
- **AC-025-2** Given an Invigilator, when they request another invigilator's duties or an unrelated room, then 403 or 404.
- **AC-025-3** Given an Invigilator viewing an assigned room, when the seating chart is shown, then it contains only candidate_id, name and seat for that room.
- **AC-025-4** Given a Viewer/Auditor, when they browse published plans, then content is read-only, drafts are hidden and mutating calls return 403.

## US-026 - See pipeline status on the dashboard  (covers R-037)
- **AC-026-1** Given sessions in different states, when S-02 is opened, then each shows counts for candidates, rooms ready, allocation, roster and publish status.
- **AC-026-2** Given the default dataset, when S-02 is opened, then it loads in <= 2 s.
- **AC-026-3** Given an Invigilator, when S-02 is opened, then only their own duties are shown.

## US-027 - Run the platform reliably  (covers R-039, R-040)
- **AC-027-1** Given a fresh clone and .env.example, when the documented one-command start is run, then the app is reachable, migrations are applied and dev seeds load only in dev, within 15 min.
- **AC-027-2** Given running containers, when they are restarted, then all data persists.
- **AC-027-3** Given an empty database, when migrations run twice, then the first applies cleanly and the second applies nothing.
- **AC-027-4** Given a pull request, when it is opened, then CI runs lint, build, unit, integration and E2E and blocks merge on any failure.

## US-028 - Security baseline  (covers R-042)
- **AC-028-1** Given stored credentials, when the database and logs are inspected, then passwords are hashed and never appear in plaintext.
- **AC-028-2** Given malicious input in forms and files, when it is submitted, then injection and script tests do not succeed.
- **AC-028-3** Given an XLSX with a zip bomb, macro or external link, when it is uploaded, then it is rejected or neutralised without executing or fetching anything.
- **AC-028-4** Given the repository, when a secret scan runs, then it finds 0 secrets.
- **AC-028-5** Given the release candidate, when Role 09 reports, then 0 Critical or High findings are open.

## US-029 - Release quality gate  (covers R-041, R-043, R-044, R-045)
- **AC-029-1** Given the performance targets, when they are measured on a seeded dataset, then results are recorded with commands and numbers.
- **AC-029-2** Given S-01..S-13, when an automated accessibility scan and keyboard walk-through run, then 0 critical issues and all primary actions reachable by keyboard.
- **AC-029-3** Given the requirements list, when tests are mapped, then each R-### has >= 1 T-### and the full E2E journey passes on a persistent DB.
- **AC-029-4** Given the P0 workflows, when a placeholder scan runs, then 0 TODO, stub, mock or coming-soon hits.
- **AC-029-5** Given the allocation engine, when property tests run, then >= 1,000 random cases show 0 hard-constraint violations.

## Edge-case coverage index
| Edge case | Criteria |
|---|---|
| Empty import | AC-006-1 |
| Malformed file | AC-006-2 |
| Duplicates | AC-006-4, AC-006-5 |
| Candidates > seats | AC-014-1 |
| Seat blocked after configuration | AC-009-3 |
| Conflicting invigilator duties | AC-018-3 |
| Concurrent allocate/publish | AC-016-1, AC-016-2, AC-019-5 |
| Failed publish | AC-019-3 |
| Re-run determinism | AC-012-1, AC-012-3 |
