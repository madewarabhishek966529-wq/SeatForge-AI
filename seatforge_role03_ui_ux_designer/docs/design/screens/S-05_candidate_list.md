# S-05 Candidate List

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Browse, search and correct candidates in a session; show allocation status per candidate.

## Roles allowed
Administrator, Exam Coordinator (view + edit); Viewer/Auditor (read-only, published sessions, A-13). Invigilator: no access.

### Role visibility rules
- Viewer: no edit controls; sees only fields included in published plan exports.
- Candidate identifiers (roll no.) are the primary label; full personal fields visible only to Admin/Coordinator (A-13).

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | FilterBar (search, subject, group, accessibility need, allocation status) + DataTable with column chooser; right inspector Drawer for edit. |
| Tablet (640–1023px) | Fewer columns by default (Roll no., Name, Subject, Status); inspector as full-height sheet. |
| Mobile (<640px) | Card list: roll no. + name headline, subject/group chips, status pill; filters in a bottom sheet. |

## Components
- FilterBar
- DataTable (sortable, selectable)
- Badge (needs accessible seat)
- StatusPill (Allocated / Unallocated / Excluded)
- Drawer
- FormField
- Pagination
- BulkBar (view-only counts; no bulk edit in P0)

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Candidates table + filters | `listCandidates` · `GET /api/v1/sessions/{sessionId}/candidates` |
| Edit candidate | `updateCandidate` · `PATCH /api/v1/sessions/{sessionId}/candidates/{candidateId}` |
| Subjects/groups filter options | `listSubjects` · `GET /api/v1/sessions/{sessionId}/subjects` |

## Actions & interaction
- Search by roll number/name.
- Sort / filter / paginate (server-side).
- Edit candidate fields (name, group, subject enrolment, accessibility need) while plan is unpublished.
- Export current filtered view is NOT offered here (exports live in S-13).
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Skeleton rows; keep filter bar interactive; pagination shows previous count until new page arrives.
- **Empty** — No candidates: EmptyState with 'Import candidates' (→ S-04) for permitted roles. Filtered-empty: 'No candidates match' + 'Clear filters'.
- **Validation** — Edit drawer validates required fields and duplicates (roll no. unique per session); errors inline with field focus.
- **Success** — Toast 'Candidate updated'; row status refreshes; if edit invalidates current allocation, Banner 'Allocation is out of date — re-run in S-08'.
- **Warning** — Rows flagged 'Unallocated after last run' use warning pill with reason link to S-09 diagnostics; 'Needs accessible seat' badge uses icon + text.
- **Error** — Row save failure keeps drawer open and shows requestId; list failure shows retry panel.
- **Forbidden** — Full-page forbidden for Invigilator; edit controls absent (not disabled) for Viewer.
- **Offline** — Stale table with 'Stale · hh:mm' chip; edit and refresh disabled.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
