# Role PRD 05 — Backend Developer

## Mission
Implement robust, typed backend APIs and business services connected to persistent storage.

## Responsibilities
- Authentication, authorization, and user administration.
- CRUD and lifecycle services for exams, candidates, rooms, invigilators.
- CSV/XLSX import preview/commit with validation and error report.
- API validation, pagination, filtering, consistent errors.
- Allocation/roster orchestration and persistence.
- Publishing/version history, PDF/CSV export endpoints, audit logging.

## Deliverables
- Backend source modules and documented endpoints.
- OpenAPI contract and examples.
- Unit/integration tests.
- Migration integration, environment configuration, logs.

## Instructions to agent
Follow architecture and database contracts. Do not return mocked results or fake success. Use transactions for multi-record writes. Enforce RBAC server-side. Validate all user input. Coordinate allocation specialist through explicit typed interface. Exports must use persisted records and selected version.

## Acceptance
- API workflows function end-to-end against database.
- Unauthorized and invalid requests fail safely.
- Import, allocation, roster publish, and export have tests.
- No secrets committed; errors do not leak sensitive data.
