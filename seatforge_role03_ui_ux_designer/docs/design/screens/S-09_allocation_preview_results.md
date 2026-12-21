# S-09 Allocation Preview / Results

> Screen spec v1.0 · owner: Role 03 · tokens: `TOKENS.json` · components: `COMPONENTS.md`
> All API operations below are **ASSUMED (A-02)** until `docs/architecture/openapi.yaml` is supplied.

## Purpose
Review the deterministic allocation: per-room seat maps with assignments, quality metrics, warnings, and (if hard constraints are infeasible) the infeasibility report. Never shows a fabricated plan.

## Roles allowed
Administrator, Exam Coordinator (full). Viewer/Auditor: read-only, published plans only (via S-12). Invigilator: no access.

### Role visibility rules
- Candidate names/roll numbers visible to Admin/Coordinator; Viewer sees published data only.
- No manual seat editing control exists (non-goal; changes happen by editing config/inputs and re-running).

## Layout by breakpoint
| Breakpoint | Layout |
|---|---|
| Desktop (≥1024px) | Header with run metadata (allocation id, engine version, input snapshot hash, validator status). Tabs: Overview · By room · By candidate · Warnings. Overview = metrics cards + room list; By room = SeatMap + candidate table side by side. |
| Tablet (640–1023px) | Tabs unchanged; SeatMap above table; metrics as 2×2. |
| Mobile (<640px) | Tabs become segmented select; one pane at a time; SeatMap in full-screen mode with candidate list sheet. |

## Components
- RunMetaBar
- Tabs
- MetricCard
- RoomList
- SeatMap (assigned mode)
- SeatInspector
- DataTable
- WarningList
- InfeasibilityReport
- ValidatorBadge
- Button (Re-run, Continue to roster)

## Data shown (→ operationId)
| Data | Operation |
|---|---|
| Allocation result and per-seat assignments | `getAllocation` · `GET /api/v1/sessions/{sessionId}/allocations/{allocationId}` |
| Warnings and infeasibility diagnostics | `listAllocationDiagnostics` · `GET /api/v1/sessions/{sessionId}/allocations/{allocationId}/diagnostics` |
| Candidates for lookup | `listCandidates` · `GET /api/v1/sessions/{sessionId}/candidates` |
| Rooms/seat maps | `getSeatMap` · `GET /api/v1/rooms/{roomId}/seat-map` |
| Re-run | `runAllocation` · `POST /api/v1/sessions/{sessionId}/allocations` |

## Actions & interaction
- Switch tabs; select room; search candidate → highlight seat (focus moves to seat, announced).
- Open warning → highlights affected candidates/seats.
- Re-run (→ S-08), Continue to roster (→ S-10/S-11), disabled when infeasible.
- Copy 'determinism fingerprint' (snapshot hash + engine version).
- Keyboard: all actions reachable by Tab order following visual order; Esc closes drawers/dialogs and returns focus to the trigger; no keyboard traps.

## States
- **Loading** — Run in progress: ProgressBar with stage text (Validating inputs → Allocating → Validating result); polling interval announced politely every 10s; cancel not offered after allocation starts.
- **Empty** — No run yet: EmptyState 'No allocation has been run' + 'Configure and run' (→ S-08).
- **Validation** — Validator status Badge: 'Validated ✓ (independent validator)' or 'Validation failed ✗' — failed validation blocks Continue and shows diagnostics; never hidden.
- **Success** — 'Allocation complete: 462 of 462 candidates seated' Banner (success) with metrics; Continue enabled.
- **Warning** — Soft-constraint warnings listed with severity, metric and affected candidates (see DESIGN_SYSTEM 'Allocation warnings & infeasibility'); Continue allowed with acknowledgement checkbox 'I reviewed N warnings'.
- **Error** — Infeasible: InfeasibilityReport replaces results ('No valid plan exists under the hard constraints') with constraint explanation, affected candidates, suggested actions; Continue disabled. Engine/service error: Banner with requestId and retry.
- **Forbidden** — Forbidden page for Invigilator; Viewer redirected to S-12 for published versions.
- **Offline** — Last-loaded result visible as stale; Re-run/Continue disabled.

## Cross-cutting rules
- Error envelope fields (`code`, `message`, `details[]`, `requestId`) map to Banner text, field errors and the 'Copy request ID' action.
- Forbidden is a *role* outcome (403 / route guard); never conflate with Error. Hidden-by-role controls are not rendered; permission-blocked-by-state controls are disabled with a visible reason.
- Offline follows the global pattern in `DESIGN_SYSTEM.md` §Global state patterns.
