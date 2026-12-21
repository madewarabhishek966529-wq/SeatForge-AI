# S-01 Login

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Authenticate a user and route them to S-02 with the correct role navigation.

## Roles allowed
Unauthenticated users (all four roles sign in here). Authenticated users are redirected to S-02.

### Role visibility rules
- All roles: identical screen; role is only known after `getCurrentUser`.
- No self-registration or public sign-up control (users are created in S-14).

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Centered 420px card on canvas, product wordmark above, footer with version and help link. |
| Tablet (640–1023px) | Same card, 480px max, 24px gutters. |
| Mobile (<640px) | Full-width card edge-to-edge with 16px gutters; wordmark top-aligned; keyboard-safe sticky submit. |

## Components
- AuthCard
- TextField (email)
- PasswordField (show/hide toggle, paste allowed)
- Button (primary)
- Banner (inline error)
- ThemeToggle

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Sign-in submit | `login` · `POST /api/v1/auth/login` |
| Post-login identity and role | `getCurrentUser` · `GET /api/v1/auth/me` |

## Actions & interaction
- Submit credentials (Enter submits).
- Toggle password visibility.
- Link 'Forgot password' shown only if A-07 (password reset) is confirmed; otherwise text 'Contact your administrator'.
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Submit button shows spinner + label 'Signing in…', fields stay editable-disabled, `aria-busy=true`; initial session check shows full-card skeleton under 300ms delay.
- **Empty** — Both fields empty; submit enabled (validation happens on submit, not by disabling the button).
- **Validation** — Inline messages under fields ('Enter your email', 'Enter your password'); focus moves to first invalid field; error summary Banner on submit.
- **Success** — Brief 'Signed in' live-region announcement then redirect to S-02 (or originally requested route).
- **Warning** — Banner: 'Your password expires in N days' (only if backend supplies it, A-08); non-blocking.
- **Error** — Generic 'Email or password is incorrect' (never reveal which); lockout state 'Too many attempts, try again in mm:ss' with countdown; 5xx shows 'Something went wrong' + requestId.
- **Forbidden** — Disabled account: 'This account is inactive. Contact your administrator.' No retry loop.
- **Offline** — OfflineBanner 'You are offline. Sign-in needs a connection.' Submit disabled with reason in `aria-describedby`.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
