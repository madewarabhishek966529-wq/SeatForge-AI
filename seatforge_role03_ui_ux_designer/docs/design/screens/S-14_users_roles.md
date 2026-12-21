# S-14 Users / Roles

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Administrators create users, assign one of four roles, deactivate accounts and reset access.

## Roles allowed
Administrator only.

### Role visibility rules
- All other roles: nav hidden, route shows forbidden state.
- Admin cannot remove their own Administrator role or deactivate themselves (control absent with explanatory hint).

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | FilterBar (role, status, search) + DataTable with role Badge and status; right Drawer for create/edit with role descriptions. |
| Tablet (640–1023px) | Fewer columns; drawer as full-height sheet. |
| Mobile (<640px) | User cards (name, email, role, status); actions in overflow menu. |

## Components
- FilterBar
- DataTable
- Badge (role)
- Drawer
- FormField
- RadioGroup (role with descriptions)
- Switch (active)
- ConfirmDialog
- Banner

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Users | `listUsers` · `GET /api/v1/users` |
| Create | `createUser` · `POST /api/v1/users` |
| Edit/role/deactivate | `updateUser` · `PATCH /api/v1/users/{userId}` |

## Actions & interaction
- Create user (name, email, role).
- Change role (ConfirmDialog lists permission differences).
- Deactivate/reactivate.
- Send invite / reset (only if A-07 confirms mechanism).
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Skeleton rows.
- **Empty** — Only the admin exists: EmptyState 'No other users yet' + 'Add user'.
- **Validation** — Email format/unique, role required; inline errors; role descriptions visible before selection.
- **Success** — Toast 'User created'; audit note 'Recorded in audit log' with link to S-15.
- **Warning** — ConfirmDialog warning when downgrading a user who is assigned in a published roster (assignments are not changed).
- **Error** — Server failure Banner with requestId; last-admin protection error explained in plain text.
- **Forbidden** — Full forbidden page for non-Admin.
- **Offline** — Stale list; mutations disabled.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
