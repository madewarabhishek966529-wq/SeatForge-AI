# S-13 Export Center

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Generate and download PDF/CSV exports of a published version: seating chart, candidate list, room summary, invigilator roster.

## Roles allowed
Administrator, Exam Coordinator (generate + download); Viewer/Auditor (download published exports only). Invigilator: no access.

### Role visibility rules
- Exports are only offered for published versions, so files always match persisted data.
- Viewer sees only export types permitted by policy (A-19).

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Version selector header; grid of ExportCards (4 types × PDF/CSV where applicable) with last-generated info; right 'Recent exports' table. |
| Tablet (640–1023px) | 2-up cards; recent exports below. |
| Mobile (<640px) | 1-up cards; recent exports as list; download via native share/save. |

## Components
- VersionSelect
- ExportCard
- StatusPill (Queued/Generating/Ready/Failed)
- DataTable
- Button
- Toast
- Banner

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Exports for version | `listExports` · `GET /api/v1/sessions/{sessionId}/plan-versions/{versionId}/exports` |
| Generate | `createExport` · `POST /api/v1/sessions/{sessionId}/plan-versions/{versionId}/exports` |
| Download | `downloadExport` · `GET /api/v1/exports/{exportId}/download` |
| Versions | `listPlanVersions` · `GET /api/v1/sessions/{sessionId}/plan-versions` |

## Actions & interaction
- Pick version (defaults to latest published).
- Generate an export; Download when Ready.
- Regenerate failed export.
- Each file shows version, generated time, checksum shown in details.
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Card skeletons; 'Generating…' pill with polling and `aria-live=polite` status.
- **Empty** — No published version: EmptyState 'Publish a plan to enable exports' → S-12.
- **Validation** — Format options limited to what each report supports (e.g., seating chart: PDF only) — unsupported options are absent, not disabled.
- **Success** — Toast 'Seating chart (PDF) ready' with Download action; focus stays on the card.
- **Warning** — Banner when a newer version exists: 'You are viewing exports for v2; v3 is latest'.
- **Error** — Failed generation: pill 'Failed' + message + 'Retry' + requestId.
- **Forbidden** — Forbidden page for Invigilator; Viewer without permission sees only allowed cards.
- **Offline** — Generate disabled; already-downloaded files unaffected (stated in tooltip).

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
