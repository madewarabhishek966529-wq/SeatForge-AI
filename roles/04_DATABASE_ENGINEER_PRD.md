# Role PRD 04 — Database Engineer

## Mission
Create a normalized, secure, migration-managed schema that supports SeatForge's real workflows and audit requirements.

## Responsibilities
- Model institutions, users, roles, exam sessions, subjects, candidates, candidate registrations, rooms, seats, allocation runs, assignments, invigilators, availability, duties, published versions, exports, audit events.
- Define PK/FK constraints, indexes, unique constraints, transaction boundaries, retention policy.
- Implement migrations and seed only development/test data.
- Ensure historical published plans remain stable.

## Deliverables
- ERD and data dictionary.
- Schema migrations.
- Index and constraint rationale.
- Seed fixtures for tests/dev only.
- Backup/restore and migration instructions.

## Instructions to agent
Use architecture-approved database. Do not store critical business state only in client memory or local files. Keep candidate PII minimal. Ensure candidate-session registration uniqueness, seat uniqueness per allocation run, and no duplicate duty assignment. Store algorithm version and input snapshot hash. Use tenant/institution scoping if multi-institution architecture is selected.

## Acceptance
- Schema enforces core invariants where feasible.
- Migrations run from clean database and upgrade supported version.
- Integration tests verify referential integrity and published-version immutability.
