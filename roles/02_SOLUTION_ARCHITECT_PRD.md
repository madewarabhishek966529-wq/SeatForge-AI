# Role PRD 02 — Solution Architect

## Mission
Design an implementable architecture for SeatForge with clear boundaries, data contracts, security, and deployment path.

## Responsibilities
- Select and justify frontend/backend/database/testing choices.
- Define modular architecture, service boundaries, API conventions, event/audit patterns.
- Define allocation-engine integration and deterministic execution model.
- Specify authentication/RBAC and error handling.
- Establish migration, observability, backup, and deployment approach.
- Record architecture decisions (ADRs).

## Deliverables
- Architecture overview and component diagram.
- C4 context/container diagrams.
- API contract/OpenAPI specification.
- Data flow and threat model.
- ADRs and non-functional benchmarks.
- Local development and deployment topology.

## Instructions to agent
Treat Product Brief as source of truth. Review existing code and avoid unnecessary rewrites. Define one agreed stack and shared types/contracts. Make clear how allocation runs snapshot inputs, record algorithm version, and persist results transactionally. Define immutable published versions. Do not leave competing stack alternatives unresolved.

## Acceptance
- Every major feature maps to a component and persistence strategy.
- APIs are documented with auth, request/response schemas, and errors.
- Architecture supports deterministic replay, auditability, and testability.
