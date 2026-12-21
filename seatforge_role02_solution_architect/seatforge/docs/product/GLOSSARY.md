# SeatForge - Glossary
| Term | Meaning |
|---|---|
| Accessible seat | Seat state ACCESSIBLE: usable seat reserved by preference for candidates with accessibility needs. |
| Allocation preview | Unpublished engine output for review; can become STALE. |
| Audit log | Append-only record of state-changing and security-relevant actions. |
| Blocked seat | Seat state BLOCKED: physically unusable; never assigned. |
| Candidate | Person sitting an exam in a session, identified by candidate_id. |
| Constraint, hard | Rule that can never be violated or silently relaxed. |
| Constraint, soft | Preference that is scored and surfaced as a warning when missed. |
| Determinism | Same input snapshot and engine version always yield identical output. |
| Draft version | Unpublished working version N+1 created by editing after publish. |
| Engine version | Identifier of the allocation engine build used for a run. |
| Exam Coordinator | Role that imports candidates, runs allocation, rosters, publishes and exports. |
| Group | Candidate attribute (for example batch or institution) used by separation rules. |
| Infeasibility report | Explanation that hard constraints cannot all be met, with shortfalls and blocking rules. |
| Invigilator | Exam supervisor assigned to rooms via the roster. |
| Plan hash | Content hash of a published snapshot used to prove integrity and match exports. |
| Publish | Atomic creation of an immutable, versioned plan snapshot. |
| Rack It Up 2026 | The event/programme SeatForge is built for. |
| Reserved seat | Seat state RESERVED: excluded from automatic allocation. |
| Roster | Assignment of invigilators to rooms and time slots. |
| STALE | State of a preview or roster whose inputs changed after it was generated. |
| Seat map | Grid of seats in a room with a state per seat. |
| SeatForge | The examination management and seating-allocation platform. |
| Separation rule | Rule keeping certain candidates beyond a radius of each other; HARD or SOFT. |
| Session | One exam sitting with date, time, subjects, candidates and rooms. |
| Snapshot | Frozen set of inputs (candidates, rooms, rules, availability) used for a run. |
| Usable seat | Seat that is USABLE or ACCESSIBLE (not BLOCKED or RESERVED). |
| Validator | Independent checker that verifies a plan against all hard constraints. |
| Viewer/Auditor | Read-only role for published plans and the audit log. |
