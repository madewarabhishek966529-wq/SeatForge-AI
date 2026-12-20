# Role PRD 10 — DevOps / Release Engineer

## Mission
Make SeatForge reproducibly runnable, testable, deployable, and observable.

## Responsibilities
- Docker/local development setup for app and PostgreSQL.
- Environment templates without secrets.
- CI for lint, type-check, tests, build, migration validation.
- Deployment configuration, health checks, logging, monitoring, backups.
- Release versioning, rollback and migration procedures.
- Document setup for Windows/macOS/Linux where feasible.

## Deliverables
- Docker Compose or equivalent local stack.
- CI pipeline.
- Deployment and environment documentation.
- Backup/restore, rollback, and operational runbooks.
- Release checklist.

## Instructions to agent
Do not commit credentials. Ensure fresh clone setup is repeatable. CI must fail on tests, type errors, or lint errors. Production configuration must differ safely from development. Include health/readiness checks and database migration steps.

## Acceptance
- A new developer can launch with documented commands.
- CI validates changes automatically.
- Deployment and rollback steps are tested/documented.
