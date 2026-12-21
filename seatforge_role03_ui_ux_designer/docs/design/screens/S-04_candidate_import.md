# S-04 Candidate Import

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Import candidates from CSV/XLSX with preview, row-level validation, duplicate detection and downloadable error report before committing.

## Roles allowed
Administrator, Exam Coordinator. Others: no access.

### Role visibility rules
- Viewer and Invigilator: nav hidden; route forbidden.
- Candidate personal data never appears in toasts, page titles or URLs.

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Stepper (1 Upload · 2 Map columns · 3 Review · 4 Commit) on top; left column file/summary, right column preview DataTable with sticky header and row-status column. |
| Tablet (640–1023px) | Stepper compact; summary above table; table scrolls horizontally inside its container. |
| Mobile (<640px) | One step per screen; summary counts as chips; rows shown as cards with errors expandable; sticky 'Back / Next' bar. |

## Components
- Stepper
- FileDropzone
- ColumnMapper
- ImportSummary
- DataTable (row status)
- StatusPill
- Banner
- ProgressBar
- Button (Download error report)
- ConfirmDialog

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Upload + parsed preview + row validation + duplicates | `previewCandidateImport` · `POST /api/v1/sessions/{sessionId}/candidate-imports` |
| Commit valid rows | `commitCandidateImport` · `POST /api/v1/sessions/{sessionId}/candidate-imports/{importId}/commit` |
| Error report download | `getImportErrorReport` · `GET /api/v1/sessions/{sessionId}/candidate-imports/{importId}/errors` |
| Subjects for mapping | `listSubjects` · `GET /api/v1/sessions/{sessionId}/subjects` |

## Actions & interaction
- Choose/drop .csv or .xlsx (max size shown, A-10).
- Map columns (auto-suggested, editable).
- Filter preview by Valid / Error / Duplicate.
- Download error report (CSV).
- Commit: choose policy for duplicates (skip / block commit) — only options the API supports (A-11).
- Cancel import (discard preview).
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Upload ProgressBar with percent + file name; parsing shows indeterminate bar 'Validating N rows…' with cancel.
- **Empty** — Step 1 shows dropzone with accepted formats and 'Download template' link. Session with zero subjects: blocked with message and link to S-03.
- **Validation** — Per-row status: Valid (check icon), Error (x icon + message text), Duplicate (copy icon + 'Duplicate of row N / existing candidate'). Summary 'Valid 480 · Errors 12 · Duplicates 8'. Commit disabled while blocking errors exist unless policy 'import valid rows only' is supported (A-11). File-level errors (wrong type, missing required column) shown in Banner above table.
- **Success** — Result panel: counts imported/skipped, 'View candidates' (→ S-05), toast + live-region summary. Import is idempotent-looking: re-commit disabled.
- **Warning** — Warning rows (e.g., unknown optional field ignored, accessibility need unparseable) shown with warning pill; do not block.
- **Error** — Server/parse failure: Banner with requestId and 'Try again'; partial commit is never implied — UI states exactly what was saved.
- **Forbidden** — Full-page forbidden state; if session is archived or has a published plan, import shows read-only Banner 'Candidates are locked; create a new plan version' (A-12).
- **Offline** — Upload and commit disabled; selected file kept in memory with banner 'Reconnect to continue'.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
