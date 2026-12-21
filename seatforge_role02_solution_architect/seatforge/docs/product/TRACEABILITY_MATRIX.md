# SeatForge - Traceability Matrix (seed)
Role 01 fills R -> US -> AC. Design (S-##), API (operationId), Table and Test (T-###) columns are filled by the other roles and the Integrator. P1 and non-goal rows have no stories by design (D-007).

| R | Requirement | Pri | US | AC | Design | API | Table | Test |
|---|---|---|---|---|---|---|---|---|
| R-001 | Authentication | P0 | US-001 | AC-001-1..AC-001-5 |  |  |  |  |
| R-002 | RBAC enforcement | P0 | US-002 | AC-002-1..AC-002-4 |  |  |  |  |
| R-003 | User management | P0 | US-003 | AC-003-1..AC-003-4 |  |  |  |  |
| R-004 | Exam sessions | P0 | US-004 | AC-004-1..AC-004-5 |  |  |  |  |
| R-005 | Subjects | P0 | US-004 | AC-004-1..AC-004-5 |  |  |  |  |
| R-006 | Candidate file import with preview | P0 | US-005, US-006 | AC-005-1..AC-005-4; AC-006-1..AC-006-8 |  |  |  |  |
| R-007 | Row validation and error report | P0 | US-006 | AC-006-1..AC-006-8 |  |  |  |  |
| R-008 | Duplicate detection | P0 | US-006 | AC-006-1..AC-006-8 |  |  |  |  |
| R-009 | Candidate list | P0 | US-005, US-007 | AC-005-1..AC-005-4; AC-007-1..AC-007-4 |  |  |  |  |
| R-010 | Atomic import commit | P0 | US-005, US-006 | AC-005-1..AC-005-4; AC-006-1..AC-006-8 |  |  |  |  |
| R-011 | Room management | P0 | US-008 | AC-008-1..AC-008-4 |  |  |  |  |
| R-012 | Seat maps | P0 | US-009 | AC-009-1..AC-009-5 |  |  |  |  |
| R-013 | Stale-state handling | P0 | US-007, US-009, US-010, US-017 | AC-007-1..AC-007-4; AC-009-1..AC-009-5; AC-010-1..AC-010-6; AC-017-1..AC-017-5 |  |  |  |  |
| R-014 | Subject-room eligibility and groups | P0 | US-010 | AC-010-1..AC-010-6 |  |  |  |  |
| R-015 | Separation rules | P0 | US-010 | AC-010-1..AC-010-6 |  |  |  |  |
| R-016 | Soft objectives and weights | P0 | US-010 | AC-010-1..AC-010-6 |  |  |  |  |
| R-017 | Deterministic allocation | P0 | US-012 | AC-012-1..AC-012-4 |  |  |  |  |
| R-018 | Hard-constraint enforcement | P0 | US-011, US-014 | AC-011-1..AC-011-5; AC-014-1..AC-014-4 |  |  |  |  |
| R-019 | Independent validator | P0 | US-013 | AC-013-1..AC-013-3 |  |  |  |  |
| R-020 | Infeasibility report | P0 | US-014 | AC-014-1..AC-014-4 |  |  |  |  |
| R-021 | Warnings and soft scoring | P0 | US-015 | AC-015-1..AC-015-4 |  |  |  |  |
| R-022 | Allocation preview | P0 | US-011 | AC-011-1..AC-011-5 |  |  |  |  |
| R-023 | Concurrency control | P0 | US-016 | AC-016-1..AC-016-4 |  |  |  |  |
| R-024 | Invigilator availability | P0 | US-017 | AC-017-1..AC-017-5 |  |  |  |  |
| R-025 | Roster generation | P0 | US-018 | AC-018-1..AC-018-6 |  |  |  |  |
| R-026 | Workload balance | P0 | US-018 | AC-018-1..AC-018-6 |  |  |  |  |
| R-027 | Versioned immutable publish | P0 | US-019 | AC-019-1..AC-019-6 |  |  |  |  |
| R-028 | Atomic publish | P0 | US-019 | AC-019-1..AC-019-6 |  |  |  |  |
| R-029 | Publish gating | P0 | US-019 | AC-019-1..AC-019-6 |  |  |  |  |
| R-030 | Version history | P0 | US-020 | AC-020-1..AC-020-3 |  |  |  |  |
| R-031 | PDF exports | P0 | US-021 | AC-021-1..AC-021-7 |  |  |  |  |
| R-032 | CSV exports | P0 | US-022 | AC-022-1..AC-022-5 |  |  |  |  |
| R-033 | Export consistency | P0 | US-021, US-022 | AC-021-1..AC-021-7; AC-022-1..AC-022-5 |  |  |  |  |
| R-034 | Audit log | P0 | US-023 | AC-023-1..AC-023-4 |  |  |  |  |
| R-035 | Audit viewer | P0 | US-024 | AC-024-1..AC-024-4 |  |  |  |  |
| R-036 | Role-scoped read-only views | P0 | US-002, US-025 | AC-002-1..AC-002-4; AC-025-1..AC-025-4 |  |  |  |  |
| R-037 | Dashboard | P0 | US-026 | AC-026-1..AC-026-3 |  |  |  |  |
| R-038 | Settings and policy defaults | P0 | US-010 | AC-010-1..AC-010-6 |  |  |  |  |
| R-039 | PostgreSQL persistence and migrations | P0 | US-027 | AC-027-1..AC-027-4 |  |  |  |  |
| R-040 | CI and setup documentation | P0 | US-027 | AC-027-1..AC-027-4 |  |  |  |  |
| R-041 | Performance | P0 | US-011, US-029 | AC-011-1..AC-011-5; AC-029-1..AC-029-5 |  |  |  |  |
| R-042 | Security baseline | P0 | US-028 | AC-028-1..AC-028-5 |  |  |  |  |
| R-043 | Accessibility and usability | P0 | US-029 | AC-029-1..AC-029-5 |  |  |  |  |
| R-044 | Test strategy | P0 | US-029 | AC-029-1..AC-029-5 |  |  |  |  |
| R-045 | No placeholders in required workflows | P0 | US-029 | AC-029-1..AC-029-5 |  |  |  |  |
| R-046 | Data retention | P1 | - | - |  |  |  |  |
| R-047 | Configurable constraint profiles | P1 | - | - |  |  |  |  |
| R-048 | Bulk edits | P1 | - | - |  |  |  |  |
| R-049 | Analytics | P1 | - | - |  |  |  |  |
| R-050 | Email notifications | P1 | - | - |  |  |  |  |
| R-051 | Multi-tenant management | P1 | - | - |  |  |  |  |
| R-052 | Export branding | P1 | - | - |  |  |  |  |
| R-053 | Version diff / compare | P1 | - | - |  |  |  |  |
| R-054 | Online exam delivery / proctoring | non-goal | - | - |  |  |  |  |
| R-055 | Grading | non-goal | - | - |  |  |  |  |
| R-056 | Payments | non-goal | - | - |  |  |  |  |
| R-057 | Non-deterministic / AI-generated seating | non-goal | - | - |  |  |  |  |
