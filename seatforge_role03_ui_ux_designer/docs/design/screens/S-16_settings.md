# S-16 Settings

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Institution and policy settings for Administrators; personal preferences (theme, password) for everyone.

## Roles allowed
Administrator (institution settings + personal), all other roles (personal preferences only).

### Role visibility rules
- Non-Admin: Institution/Policy tabs not rendered.
- No export branding, multi-tenant or notification settings in P0 (P1).

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Vertical tabs: Profile · Appearance · Institution · Policy defaults; content max 720px. |
| Tablet (640–1023px) | Tabs as horizontal scroller. |
| Mobile (<640px) | Tabs as list → detail navigation. |

## Components
- Tabs (vertical/list)
- FormField
- TextField
- Select
- ThemeToggle
- PasswordChangeForm
- Switch
- Button
- Banner

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Settings | `getSettings` · `GET /api/v1/settings` |
| Update institution/policy | `updateSettings` · `PATCH /api/v1/settings` |
| Change password | `changePassword` · `POST /api/v1/auth/password` |
| Identity | `getCurrentUser` · `GET /api/v1/auth/me` |

## Actions & interaction
- Change password.
- Choose theme (light / dark / system) — local preference.
- Admin: institution name, default policy values (A-21).
- Save with explicit button; dirty guard.
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Form skeleton per tab.
- **Empty** — Not applicable; defaults pre-filled.
- **Validation** — Password rules shown before typing; mismatch/weak errors inline; policy numbers bounded.
- **Success** — Toast 'Settings saved'; password change signs out other sessions only if API does so (A-08).
- **Warning** — Changing policy defaults warns 'Applies to new sessions only; published plans are unchanged'.
- **Error** — Failure Banner with requestId; form values retained.
- **Forbidden** — Institution/Policy tabs absent for non-Admin; direct URL shows forbidden state within Settings shell.
- **Offline** — Theme preference works offline (local); server-backed fields disabled.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
