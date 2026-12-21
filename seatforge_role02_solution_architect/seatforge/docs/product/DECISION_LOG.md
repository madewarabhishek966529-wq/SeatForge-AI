# SeatForge - Decision Log
Changes to any entry require a new row (never an edit) and a version bump.
| ID | Decision | Reason |
|---|---|---|
| D-001 | Invigilator roster algorithm is owned by Role 06; Role 05 orchestrates and persists it | Pack-level decision: same determinism and validator needs |
| D-002 | Acceptance criteria IDs are AC-<story number>-n (for example AC-006-3 belongs to US-006) | Keeps stories and criteria traceable without a lookup table |
| D-003 | Each candidate has exactly one subject per session | Matches the rule that a candidate is assigned at most once per session (OPQ-12) |
| D-004 | RESERVED seats are excluded from automatic allocation and usable counts | Simple, verifiable seat accounting (OPQ-09) |
| D-005 | Hard constraints are never relaxed, even on user request; the system suggests changes instead | Brief: hard rules are never silently relaxed and no plan is fabricated |
| D-006 | No unpublish in P0; a new version supersedes | Preserves immutability and a clean audit trail (OPQ-11) |
| D-007 | P1 items get R-IDs but no stories or criteria in v1.0 | Keeps P0 plan focused; P1 detail is planned after M6 |
| D-008 | Administrator cannot publish; Coordinator cannot manage users or settings | Separation of duties (OPQ-18); needs owner confirmation |
| D-009 | Duplicate candidate_id in a file flags all occurrences and imports none | Avoids silently choosing between conflicting records (OPQ-08) |
| D-010 | Allocation is order-independent: same candidate set gives same output regardless of import order | Strengthens R-017 for defensibility |
