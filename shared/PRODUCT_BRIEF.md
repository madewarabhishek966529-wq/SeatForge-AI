# Shared Product Brief — SeatForge

## 1. Product vision
Make examination planning accurate, reproducible, explainable, and efficient for institutions managing exams, rooms, candidates, and invigilators.

## 2. Personas
- **Administrator:** configures institution, users, exam sessions, rooms, and policies.
- **Exam Coordinator:** imports candidate lists, runs allocations, reviews conflicts, publishes seating.
- **Invigilator:** views assigned sessions, rooms, duties, and roster.
- **Auditor/Viewer:** reads published plans and exports without modifying them.

## 3. Core workflows
1. Admin creates institution and exam session.
2. Coordinator imports candidates (CSV/XLSX) and validates rows.
3. Coordinator defines exam subjects, candidate groups, room capacity, room layout, blocked seats, accessibility requirements, and separation rules.
4. Coordinator runs allocation preview.
5. System generates deterministic seat allocation with explanation and validation results.
6. Coordinator reviews warnings, resolves constraints, and reruns as needed.
7. Coordinator generates invigilator roster under availability, workload, qualification, and conflict constraints.
8. Coordinator publishes a versioned plan.
9. Users view role-authorized seating and duty lists; coordinator downloads PDFs and CSVs.
10. System records audit events and retains prior published versions.

## 4. Functional requirements
### Identity and access
- Secure login/logout, user management, RBAC, password reset flow.
- Roles: Admin, Coordinator, Invigilator, Viewer.
- Server-side authorization for every protected operation.

### Exam/session management
- Create/edit/archive exam sessions with date, time, duration, subject, and status.
- Avoid overlapping session scheduling where policy prohibits it.
- Import candidates with row-level validation and duplicate detection.
- Import preview before commit; downloadable error report.

### Rooms and seat maps
- Create rooms with dimensions, rows, columns, capacity, and properties.
- Seat IDs are stable and unique within a room.
- Mark seats unavailable, reserved, accessible, or otherwise restricted.
- Validate room capacity against usable seats.
- Visual seat map accurately reflects persisted configuration.

### Allocation
- Deterministic engine with explicit constraints, objective priorities, and version.
- Hard constraints cannot be violated; soft constraints are scored and surfaced.
- Preview, validation report, explainability, rerun, and manual adjustments with audit.
- Prevent duplicate candidate-seat assignments and seat overbooking.
- Store allocation run input snapshot, algorithm version, output, and diagnostics.

### Invigilator rostering
- Availability and qualifications.
- Workload limits and fairness objective.
- No overlapping assignments; avoid prohibited candidate/invigilator conflicts.
- Preview, review, publish, and version roster.
- Explain unassigned duties and constraint failures.

### Publishing and exports
- Publish plan with version and timestamp.
- Generate printable PDF seating chart, candidate seat list, room summary, invigilator duty roster, and allocation report.
- Export CSV where appropriate.
- Generated files must be based on real stored records and reflect the selected published version.

### Audit and system quality
- Audit logs for sensitive mutations and publishing.
- Search/filter/pagination.
- Consistent validation errors and server logs.
- Database migrations and backup/restore guidance.

## 5. Non-functional requirements
- Reliability: transactions for imports, allocation persistence, and publish operations.
- Security: least privilege, password hashing, input validation, secure secrets, rate limiting on auth.
- Performance: define benchmarks in architecture; target usable response times for institutional scale and document tested dataset sizes.
- Accessibility: keyboard navigation, semantic controls, contrast, readable print output.
- Responsive: desktop-first planning interface; usable tablet/mobile views.
- Maintainability: typed contracts, modular services, tests, lint/format, documented decisions.

## 6. Allocation rules: baseline
Hard constraints (configurable policy, never silently relaxed):
- Each candidate assigned at most once per exam session.
- Each assigned candidate receives one usable seat in an eligible room.
- Seat is assigned to at most one candidate.
- Room capacity and blocked-seat restrictions honored.
- Candidate is assigned only to relevant exam subject/session.
- Separation constraints, when configured as hard rules, are satisfied.

Soft constraints (configurable priorities):
- Spread candidates from same group/subject across rooms or seats.
- Balance room occupancy.
- Minimize unused capacity / avoid overcrowding based on policy.
- Prefer accessible seats for candidates who need them.
- Balance invigilator workload.

If hard constraints are infeasible, return an explicit infeasibility report; do not fabricate a valid plan.

## 7. Acceptance criteria
- A full user journey works against a persistent database.
- Allocation output passes independent validator.
- Identical input snapshot and engine version produce identical output.
- Conflicts and infeasibility are visible with actionable explanations.
- Published plans are immutable snapshots; edits create a new version.
- PDFs and CSVs match persisted data.
- Role restrictions are tested.
- No unfinished placeholders in required workflows.
