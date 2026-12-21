# S-12 Publish / Version History

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Publish an immutable versioned plan (allocation + roster) and browse prior versions; editing after publish means creating a new version.

## Roles allowed
Administrator, Exam Coordinator (publish); Viewer/Auditor (read-only history and published plans). Invigilator: sees only their own published duties via S-11; no access here.

### Role visibility rules
- Publish and 'Create new draft from vN' controls absent for Viewer.
- Invigilator: nav hidden.

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Left: pre-publish checklist card (allocation validated, roster validated, warnings acknowledged) + 'Publish' button; right: version Timeline with version number, author, time, summary, hash, status. |
| Tablet (640–1023px) | Stacked; checklist first. |
| Mobile (<640px) | Stacked; Timeline as expandable list; Publish bar sticky at bottom. |

## Components
- ChecklistCard
- VersionTimeline
- VersionDiffSummary
- ConfirmDialog (type version to confirm)
- Badge (Published / Superseded / Draft)
- Button
- Banner

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Version list | `listPlanVersions` · `GET /api/v1/sessions/{sessionId}/plan-versions` |
| Version detail | `getPlanVersion` · `GET /api/v1/sessions/{sessionId}/plan-versions/{versionId}` |
| Publish | `publishPlan` · `POST /api/v1/sessions/{sessionId}/plan-versions` |
| Pre-publish checks | `getAllocation` · `GET /api/v1/sessions/{sessionId}/allocations/{allocationId}` |
| Roster status | `getRoster` · `GET /api/v1/sessions/{sessionId}/rosters/{rosterId}` |

## Actions & interaction
- Publish (ConfirmDialog states immutability: 'Published versions cannot be edited. To change, create a new version.').
- View version (read-only snapshot) with diff summary vs previous.
- Create new draft from a published version (→ S-08).
- Open Export Center for a version (→ S-13).
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Timeline skeleton; checklist items show spinners individually.
- **Empty** — No versions: 'Nothing published yet' + checklist guidance.
- **Validation** — Publish disabled until all checklist items pass; each failed item links to its screen and states why in text.
- **Success** — Toast + live announcement 'Version 3 published'; timeline gains a highlighted entry; Export button shown.
- **Warning** — Superseded versions flagged with 'Superseded by vN'; publishing with acknowledged warnings records the acknowledgement count.
- **Error** — Publish failure: nothing partial is implied — Banner 'Version was not published' with requestId; stale-input error ('Inputs changed since validation — re-validate') offers Retry.
- **Forbidden** — Forbidden page for Invigilator; publish controls hidden for Viewer.
- **Offline** — History stale-readable; Publish disabled.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
