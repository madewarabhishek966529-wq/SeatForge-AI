# SeatForge - User Stories
Version 1.0. Each story is independently testable; criteria are in ACCEPTANCE_CRITERIA.md (AC-<story number>-n).

## W1 - Access and users
### US-001 - Log in
- **As** All users, **I want to** log in with email and password so that I reach the features of my role.
- **Requirements:** R-001
- **Criteria:** AC-001-1..AC-001-5 (5)

### US-002 - Enforce role permissions
- **As** All users, **I want to** have every action restricted to my role so that data and operations are protected.
- **Requirements:** R-002, R-036
- **Criteria:** AC-002-1..AC-002-4 (4)

### US-003 - Manage users and roles
- **As** Administrator, **I want to** create, change and deactivate users so that access matches staffing.
- **Requirements:** R-003
- **Criteria:** AC-003-1..AC-003-4 (4)

## W2 - Sessions and subjects
### US-004 - Create exam sessions and subjects
- **As** Administrator, Exam Coordinator, **I want to** create a session with subjects so that I can plan an exam day.
- **Requirements:** R-004, R-005
- **Criteria:** AC-004-1..AC-004-5 (5)

### US-026 - See pipeline status on the dashboard
- **As** All users, **I want to** see where each session stands so that I know the next step.
- **Requirements:** R-037
- **Criteria:** AC-026-1..AC-026-3 (3)

## W3 - Candidate import
### US-005 - Import candidates (happy path)
- **As** Exam Coordinator, **I want to** upload a candidate file and preview it so that I can commit clean data.
- **Requirements:** R-006, R-009, R-010
- **Criteria:** AC-005-1..AC-005-4 (4)

### US-006 - Handle import errors and duplicates
- **As** Exam Coordinator, **I want to** see exactly what is wrong with my file so that I can fix it without corrupting data.
- **Requirements:** R-006, R-007, R-008, R-010
- **Criteria:** AC-006-1..AC-006-8 (8)

### US-007 - Browse and correct candidates
- **As** Exam Coordinator, **I want to** search, filter and correct candidates so that the data is right before allocation.
- **Requirements:** R-009, R-013
- **Criteria:** AC-007-1..AC-007-4 (4)

## W4 - Rooms and seat maps
### US-008 - Manage rooms
- **As** Administrator, **I want to** maintain rooms so that allocation has accurate capacity.
- **Requirements:** R-011
- **Criteria:** AC-008-1..AC-008-4 (4)

### US-009 - Edit seat maps
- **As** Exam Coordinator, Administrator, **I want to** mark seats blocked, reserved or accessible so that only real seats are used.
- **Requirements:** R-012, R-013
- **Criteria:** AC-009-1..AC-009-5 (5)

## W5 - Allocation configuration
### US-010 - Configure allocation and policy
- **As** Exam Coordinator, Administrator, **I want to** configure eligibility, groups, separation rules and weights so that the engine follows institutional policy.
- **Requirements:** R-014, R-015, R-016, R-038, R-013
- **Criteria:** AC-010-1..AC-010-6 (6)

## W6 - Allocation run and review
### US-011 - Run allocation preview
- **As** Exam Coordinator, **I want to** run an allocation preview so that I can review a proposed seating plan.
- **Requirements:** R-018, R-022, R-041
- **Criteria:** AC-011-1..AC-011-5 (5)

### US-012 - Reproducible allocation
- **As** Exam Coordinator, Auditor, **I want to** get identical results from identical inputs so that plans are defensible.
- **Requirements:** R-017
- **Criteria:** AC-012-1..AC-012-4 (4)

### US-013 - Independent validation
- **As** Exam Coordinator, Auditor, **I want to** have every plan checked by an independent validator so that I can trust it.
- **Requirements:** R-019
- **Criteria:** AC-013-1..AC-013-3 (3)

### US-014 - Infeasibility report
- **As** Exam Coordinator, **I want to** get a clear explanation when no valid plan exists so that I can fix inputs.
- **Requirements:** R-020, R-018
- **Criteria:** AC-014-1..AC-014-4 (4)

### US-015 - Review warnings and scores
- **As** Exam Coordinator, **I want to** see soft-constraint misses so that I can judge plan quality.
- **Requirements:** R-021
- **Criteria:** AC-015-1..AC-015-4 (4)

### US-016 - Safe concurrent operations
- **As** Exam Coordinator, **I want to** be protected from conflicting simultaneous operations so that plans stay consistent.
- **Requirements:** R-023
- **Criteria:** AC-016-1..AC-016-4 (4)

## W7 - Invigilator roster
### US-017 - Enter invigilator availability
- **As** Invigilator, Exam Coordinator, **I want to** record when invigilators can work so that rosters are feasible.
- **Requirements:** R-024, R-013
- **Criteria:** AC-017-1..AC-017-5 (5)

### US-018 - Generate a conflict-free roster
- **As** Exam Coordinator, **I want to** generate an invigilator roster so that every room is covered without conflicts.
- **Requirements:** R-025, R-026
- **Criteria:** AC-018-1..AC-018-6 (6)

## W8 - Publish and versions
### US-019 - Publish a versioned plan
- **As** Exam Coordinator, **I want to** publish an immutable version so that everyone works from one official plan.
- **Requirements:** R-027, R-028, R-029
- **Criteria:** AC-019-1..AC-019-6 (6)

### US-020 - View version history
- **As** Exam Coordinator, Auditor, **I want to** see every version so that changes are traceable.
- **Requirements:** R-030
- **Criteria:** AC-020-1..AC-020-3 (3)

## W9 - Exports
### US-021 - Export PDFs
- **As** Exam Coordinator, Viewer, **I want to** download PDFs so that plans can be posted and printed.
- **Requirements:** R-031, R-033
- **Criteria:** AC-021-1..AC-021-7 (7)

### US-022 - Export CSVs
- **As** Exam Coordinator, Viewer, **I want to** download CSVs so that data can be reused in other tools.
- **Requirements:** R-032, R-033
- **Criteria:** AC-022-1..AC-022-5 (5)

## W10 - Audit and read-only views
### US-023 - Record an audit trail
- **As** Administrator, Auditor, **I want to** have every change recorded so that actions are accountable.
- **Requirements:** R-034
- **Criteria:** AC-023-1..AC-023-4 (4)

### US-024 - Browse the audit log
- **As** Administrator, Auditor, **I want to** search the audit log so that I can investigate events.
- **Requirements:** R-035
- **Criteria:** AC-024-1..AC-024-4 (4)

### US-025 - Role-scoped read-only views
- **As** Invigilator, Viewer/Auditor, **I want to** see only what my role needs so that data stays protected.
- **Requirements:** R-036
- **Criteria:** AC-025-1..AC-025-4 (4)

### US-027 - Run the platform reliably
- **As** Developer, Administrator, **I want to** start the system from a clean clone with persistent data so that deployment is repeatable.
- **Requirements:** R-039, R-040
- **Criteria:** AC-027-1..AC-027-4 (4)

### US-028 - Security baseline
- **As** Administrator, Security, **I want to** have baseline protections so that candidate data is safe.
- **Requirements:** R-042
- **Criteria:** AC-028-1..AC-028-5 (5)

### US-029 - Release quality gate
- **As** Product owner, QA, **I want to** verify quality so that release decisions rest on evidence.
- **Requirements:** R-041, R-043, R-044, R-045
- **Criteria:** AC-029-1..AC-029-5 (5)
