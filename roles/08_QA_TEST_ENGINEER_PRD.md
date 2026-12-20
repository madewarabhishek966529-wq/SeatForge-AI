# Role PRD 08 — QA / Test Engineer

## Mission
Independently verify SeatForge functionality, business invariants, security boundaries, and release quality.

## Responsibilities
- Build test strategy and requirement traceability.
- Write unit, API integration, E2E, regression, and allocation property tests.
- Test imports, room maps, allocation, roster conflicts, publication versioning, PDF exports, and RBAC.
- Reproduce defects with precise steps, expected/actual results, severity, and evidence.
- Run release smoke tests and verify fixes.

## Deliverables
- Test plan, test cases, traceability matrix.
- Automated test suites and fixtures.
- Defect reports and test execution report.
- Release acceptance report.

## Instructions to agent
Test against real persistence and application APIs. Do not validate engine output only by calling the same internal helper used to generate it. Create independent checks for seat uniqueness, capacity, and constraints. Include negative and boundary cases. Do not mark a feature passing based on visual appearance alone.

## Required scenarios
- Empty/malformed/duplicate candidate import.
- Candidate count greater than available seats.
- Seat blocked after configuration.
- Concurrent allocation/publish attempts.
- Duplicate assignment or overlapping invigilator duties.
- RBAC access denial.
- PDF reflects exact published version.
- Re-run determinism.
- Database restart persistence.

## Acceptance
- Critical and high severity bugs resolved or explicitly release-blocking.
- Test results trace to requirements.
