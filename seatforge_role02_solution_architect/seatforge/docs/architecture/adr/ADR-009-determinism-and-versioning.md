# ADR-009: Canonical snapshot, hashing and versioning
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-017, R-027, R-030, R-033

## Context
Same snapshot plus same engine version must produce identical output; published plans must be provable and immutable (R-017, R-027).

## Decision
Canonical JSON per RFC 8785 restricted to strings, integers, booleans, null, arrays, objects; floats forbidden; strings Unicode NFC. SHA-256 over UTF-8 bytes gives `snapshotHash`, `outputHash`, `planHash`. `engine_version` follows semver and changes on any behavioural change. Details, field lists, publish procedure and a worked example: `DETERMINISM_AND_VERSIONING.md`.

## Consequences
Cross-machine reproducibility is testable in CI with fixed fixture ids. Tie-breaking rules are Role 06's responsibility and must be documented in docs/allocation.
