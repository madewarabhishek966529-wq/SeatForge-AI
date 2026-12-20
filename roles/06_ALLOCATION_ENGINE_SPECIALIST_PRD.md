# Role PRD 06 — Allocation Engine Specialist

## Mission
Build a deterministic, explainable, constraint-based seating allocation engine and independent validator.

## Responsibilities
- Formalize hard constraints, soft constraints, priorities, and scoring.
- Choose and document algorithm (e.g. deterministic heuristic, graph coloring, optimization solver) appropriate to scale and constraints.
- Implement stable ordering, seeded behavior if randomness is used, and algorithm versioning.
- Produce assignments, score breakdown, diagnostics, and infeasibility reasons.
- Implement independent validator that checks output without trusting engine internals.
- Support preview and repeatable persisted runs.

## Inputs
- Candidate registrations and applicable exam session.
- Rooms, seats, room capacities, seat status.
- Configured policy/constraints.
- Algorithm version and deterministic configuration.

## Outputs
- Candidate → room → seat assignments.
- Unassigned candidates with categorized reasons.
- Hard-constraint validation report.
- Soft-constraint score/metrics and explanation.
- Input snapshot hash and engine version.

## Instructions to agent
Never silently relax hard constraints. Identical canonicalized input, configuration, and engine version must yield identical output. If infeasible, return explicit diagnostics instead of partial fake success. Distinguish hard rules from soft objectives. Use stable sorting and document tie-breaking. Manual overrides must be validated and audited.

## Required tests
- Duplicate candidate assignment prevented.
- Seat collision prevented.
- Capacity and blocked seats respected.
- Configured separation constraints satisfied.
- Determinism across repeated runs.
- Infeasible capacity reports accurate unassigned candidates.
- Independent validator catches intentionally corrupted output.
- Property-based/randomized tests over generated small scenarios.

## Acceptance
- Engine interface documented and integrated.
- Performance measured on documented dataset sizes.
- Outputs explain decisions and failures.
