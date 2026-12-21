# SeatForge - Open Policy Questions
No stakeholder policy answers were supplied (A-01). Every item has a PROPOSED-DEFAULT that downstream roles may use until the approver decides. Changing a default after approval requires a DECISION_LOG entry and a version bump.

| ID | Question | Default | Approver | Affects |
|---|---|---|---|---|
| OPQ-01 | Separation radius and which rules are HARD | PROPOSED-DEFAULT: Radius 1 (8 neighbours incl. diagonals); explicit CANDIDATE_PAIR rules are HARD; SAME_GROUP and SAME_SUBJECT default SOFT and may be promoted to HARD by the coordinator | Project owner + Exam Controller | R-015, R-016 |
| OPQ-02 | Fairness definition for occupancy balance | PROPOSED-DEFAULT: Soft target: occupancy % difference between rooms serving the same subject pool <= 10 percentage points | Exam Controller | R-016, R-021 |
| OPQ-03 | Invigilator workload limits | PROPOSED-DEFAULT: Max 3 duties per day; duty = one room in one time slot; min 30 min gap between duties in different rooms; spread (max-min) <= 1 when feasible | Exam Controller | R-025, R-026 |
| OPQ-04 | Session overlap policy | PROPOSED-DEFAULT: Hard: a room cannot host two sessions at overlapping times; an invigilator cannot hold overlapping duties across sessions; a candidate sits one subject per session | Project owner | R-004, R-025 |
| OPQ-05 | Invigilator ratio | PROPOSED-DEFAULT: 1 invigilator per 40 occupied seats per room, rounded up, minimum 1 | Exam Controller | R-025 |
| OPQ-06 | Retention | PROPOSED-DEFAULT: Candidate PII 12 months after session ARCHIVED; audit log 36 months | Institution data-protection owner | R-046 |
| OPQ-07 | Accessibility seat policy | PROPOSED-DEFAULT: Candidates flagged accessibility_needs=Y are preferred for ACCESSIBLE seats (SOFT); a miss is a WARN, not infeasible | Exam Controller | R-016, R-021 |
| OPQ-08 | Import columns and limits | PROPOSED-DEFAULT: Required: candidate_id, full_name, subject_code. Optional: group, accessibility_needs (Y/N), email. Max 10 MB / 20,000 rows. Duplicate candidate_id: flag all occurrences, import none | Project owner | R-006..R-008 |
| OPQ-09 | Meaning of RESERVED seats | PROPOSED-DEFAULT: RESERVED seats are excluded from automatic allocation and from usable count; no manual assignment in P0 | Exam Controller | R-012 |
| OPQ-10 | Password and session policy | PROPOSED-DEFAULT: Min 12 characters; lockout after 5 failures in 15 min for 15 min; idle timeout 30 min; local email+password in P0, SSO is P1 | Security (Role 09) + Project owner | R-001, R-042 |
| OPQ-11 | Withdrawing a published plan | PROPOSED-DEFAULT: No unpublish in P0; a new version supersedes the old one | Project owner | R-027, R-030 |
| OPQ-12 | Mixed-subject rooms | PROPOSED-DEFAULT: A room may host several subjects in the same time slot; each candidate has exactly one subject per session | Exam Controller | R-014, R-017 |
| OPQ-13 | Time zone | PROPOSED-DEFAULT: Store UTC; display in institution-configured zone (single zone per institution) | Project owner | R-004, R-024 |
| OPQ-14 | Publish prerequisites incl. roster | PROPOSED-DEFAULT: Publish requires a complete roster with 0 hard conflicts and 0 shortfall | Project owner | R-029 |
| OPQ-15 | Sizing and performance targets | PROPOSED-DEFAULT: Up to 20,000 candidates and 500 rooms per session; preview <= 30 s at 5,000/100 and <= 120 s at 20,000/400 | Project owner | R-022, R-041 |
| OPQ-16 | Audit visibility | PROPOSED-DEFAULT: Administrator and Viewer/Auditor read the audit log; no one can edit it | Project owner | R-035 |
| OPQ-17 | Authentication method | PROPOSED-DEFAULT: Local accounts in P0; SSO/OIDC in P1 | Project owner | R-001 |
| OPQ-18 | Administrator vs Coordinator duties | PROPOSED-DEFAULT: Administrator: users, settings, rooms, sessions, read-all, audit; Coordinator: candidates, config, allocation, roster, publish, exports; Administrator cannot publish (separation of duties) | Project owner | R-002 |
| OPQ-19 | Accessibility standard | PROPOSED-DEFAULT: WCAG 2.1 AA for S-01..S-13 | Project owner | R-043 |
