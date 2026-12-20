# SeatForge — Complete PRD & Multi-Agent Development Pack

**SeatForge** is a complete examination management and seating-allocation platform built for **Rack It Up 2026**. It replaces spreadsheets and manual room planning with deterministic, constraint-based allocation, validated seat maps, automatic invigilator rostering, and downloadable PDF documentation.

This pack provides role-specific PRDs and agent instructions. Every role must build toward one integrated, production-minded application—not a UI-only demo.

## Product goals
- Persistent database and auditable operations.
- Deterministic seating allocation: same inputs + same constraints + same algorithm version = same allocation.
- Validated room layouts and seat maps.
- Conflict-aware invigilator roster generation.
- Printable/exportable PDF reports.
- Role-based access, validation, useful error states, and tests.
- No placeholder screens, fake data in production paths, or buttons without working behavior.

## Suggested stack (confirm during architecture phase)
- Frontend: React + TypeScript + Vite; responsive UI.
- Backend: Node.js + TypeScript + NestJS or Express (architecture agent selects and documents one).
- Database: PostgreSQL with migrations.
- Auth: secure session or JWT strategy, password hashing, RBAC.
- PDF: server-side PDF generation.
- Testing: unit, integration, end-to-end, and allocation property tests.
- Deployment: Docker-based local environment and documented production configuration.

## Role sequence
1. Product Manager
2. Solution Architect
3. UI/UX Designer
4. Database Engineer
5. Backend Developer
6. Allocation Engine Specialist
7. Frontend Developer
8. QA / Test Engineer
9. Security Engineer
10. DevOps / Release Engineer
11. Technical Writer / Documentation Engineer

Roles collaborate through shared contracts in `/shared`. The architect owns final technical decisions. QA independently verifies acceptance criteria. Security and DevOps review before release.

## Shared definition of done
- Requirement traced to implementation and test.
- Inputs validated server-side.
- Persistence verified after reload/restart.
- Loading, empty, success, and error states implemented.
- No hard-coded production records or simulated API results.
- Accessibility and responsive behavior reviewed.
- Tests pass; known limitations documented.
- API/schema changes communicated and versioned.
"# SeatForge-AI" 
