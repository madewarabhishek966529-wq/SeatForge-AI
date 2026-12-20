# SeatForge Agent Collaboration Protocol

## Order of work
1. Product Manager locks scope and acceptance criteria.
2. Architect approves stack, module boundaries, API, schema, and ADRs.
3. Designer delivers screen and interaction specifications.
4. Database Engineer delivers schema/migrations.
5. Backend and Allocation Engine work against agreed contracts.
6. Frontend integrates real APIs and design.
7. QA tests continuously; Security reviews early and at release.
8. DevOps establishes CI/local environment from the beginning and hardens release.
9. Technical Writer documents verified outcomes.

## Coordination rules
- Read README and shared Product Brief first.
- Do not overwrite another role's decisions without proposing a documented change.
- Use one shared source of truth for API and schema.
- Contract changes require a versioned note and notification to impacted roles.
- Keep tasks small, reviewable, and committed locally.
- No `git push` unless explicitly authorized by project owner.
- Never commit API keys, passwords, tokens, personal candidate data, or production exports.
- Avoid fake data outside isolated test/dev fixtures.
- Report: files changed, decisions, tests run, results, known risks, next dependency.

## Definition of done for a feature
- Requirement and acceptance criteria met.
- Persisted state and server validation implemented.
- Automated tests added and passing.
- Role permissions enforced.
- UI states and accessibility covered.
- Documentation updated.
- QA independently verifies.
