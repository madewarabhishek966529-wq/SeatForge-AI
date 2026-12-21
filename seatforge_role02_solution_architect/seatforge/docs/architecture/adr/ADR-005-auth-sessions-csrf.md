# ADR-005: Authentication, sessions and CSRF
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-001, R-003, R-042, OPQ-10, OPQ-17

## Context
Requirements: login with lockout (5 failures/15 min), 30 min idle timeout, deactivation effective within 60 s, no secrets in code, CSRF safe (R-001, R-042). Email delivery is P1, so no invitation or reset email exists in P0.

## Decision
Local accounts: email + password hashed with Argon2id. **Server-side sessions:** an opaque 256-bit random id stored hashed (SHA-256) in `user_sessions` with `last_seen_at`; cookie `sf_session` is HttpOnly, Secure, SameSite=Lax, Path=/; idle expiry 30 min (sliding), absolute expiry 12 h. Deactivation deletes the user's sessions in the same transaction. **CSRF:** synchronizer token returned by `login` and `getCurrentUser`, sent as `X-CSRF-Token` on every non-GET request, checked against the session; plus Origin/Host check on all non-GET. `login` is protected by SameSite and Origin check because no session exists yet. **Lockout:** counters in `login_attempts` per account; 5 failures in 15 min lock for 15 min (423); the error for unknown email is identical to wrong password. **Onboarding without email:** `createUser` returns a one-time temporary password and sets `mustChangePassword`; until it is changed only `changePassword`, `getCurrentUser` and `logout` are allowed. SSO/OIDC is P1 (OPQ-17).

## Consequences
Revocation is immediate, no JWT blacklist needed. Temporary passwords are shown once to the Administrator, never logged or stored in plaintext; Role 09 reviews this trade-off. Every request costs one indexed session lookup.
