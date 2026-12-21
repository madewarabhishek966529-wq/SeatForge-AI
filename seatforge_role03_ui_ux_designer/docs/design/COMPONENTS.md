# Component Inventory v1.0
Names are a contract (PascalCase). Props listed are the design-level API; implementation may add internals. Every interactive component has states: default, hover, focus-visible, active, disabled, (loading, error where noted).

## Layout & navigation
| Component | Props | Variants | States / notes |
|---|---|---|---|
| AppShell | role, session?, children | desktop / tablet-rail / mobile-tabs | skip-link "Skip to main content" first focusable |
| SideNav | items[{id,label,icon,screenId}], collapsed | expanded, rail | current item `aria-current="page"` |
| TopBar | session?, user, onThemeChange | – | contains user menu (Sign out) |
| PageHeader | title, description?, actions[], breadcrumbs? | – | title = `h1` |
| Tabs | tabs[], value, onChange, orientation | horizontal, vertical | roving tabindex, arrow keys |
| Stepper | steps[{label,status}], current | horizontal, compact | statuses: complete, current, attention, locked |
| Drawer | open, title, size, onClose | right (≥640), sheet (mobile) | focus trap, Esc closes |
| Accordion | items[], multiple | – | `aria-expanded` |
| Card | title?, actions? | flat, outlined | – |

## Inputs
| Component | Props | Variants | States |
|---|---|---|---|
| Button | label, icon?, variant, size, loading | primary, secondary, danger, ghost, link | loading (spinner + label kept), disabled (+`aria-describedby` reason) |
| IconButton | icon, aria-label, tooltip | – | min 44px touch |
| TextField | label, value, hint?, error?, required | text, email, search | error, readonly |
| PasswordField | as TextField + show toggle | – | paste allowed; toggle `aria-pressed` |
| Select / Combobox | label, options, value, searchable | single, multi | empty, loading options |
| Checkbox / RadioGroup / Switch | label, checked, description? | – | indeterminate (checkbox) |
| SegmentedControl | options[], value | 2–4 options | arrow-key nav |
| DatePicker / TimeRange | label, value, min, max | date, datetime, range | typed entry always possible (WCAG 2.5.7) |
| FileDropzone | accept, maxSize, onFile | – | drag-over, uploading, rejected; keyboard-activatable |
| FormField | label, hint, error, children | – | wires `aria-describedby`/`aria-invalid` |
| WeightSlider | label, min, max, value | with numeric input | slider + number field both editable |
| ColumnMapper | sourceColumns[], targetFields[] | – | auto-suggested, unmapped warning |

## Feedback
| Component | Props | Variants | Notes |
|---|---|---|---|
| Banner | tone, title, body, actions, requestId? | info, success, warning, danger | icon + text always; `role` per tone |
| Toast | tone, message, action? | – | polite live region, pausable |
| OfflineBanner | lastSync? | – | sticky top |
| ConfirmDialog | title, body, confirmLabel, tone, requireText? | default, destructive, type-to-confirm | focus on safest action |
| EmptyState | icon, title, description, action? | – | – |
| Skeleton / Spinner / ProgressBar | value?, label | determinate, indeterminate | `role="progressbar"` |
| Tooltip | content | – | also on focus; not sole carrier of information |
| StatusPill / Badge | tone, label, icon | neutral, info, success, warning, danger | text mandatory |

## Data display
| Component | Props | Variants | States |
|---|---|---|---|
| DataTable | columns, rows, sort, selection, density, pagination | table (≥640), card list (mobile) | loading skeleton, empty, error, row-expand |
| FilterBar | filters[], onChange, onClear | – | chips for active filters |
| Pagination | page, pageSize, total | – | announces "Page n of N" |
| StatCard / MetricCard | label, value, delta?, tone | – | – |
| KeyValueList | items[] | – | – |
| VersionTimeline | versions[] | – | published, superseded, draft |
| ChecklistCard | items[{label,status,link}] | – | pass/fail/pending with icon+text |
| RoomCard | room, stats, thumbnail | grid, row | warning pills |
| SessionCard | session, status, nextAction | – | – |
| DutyList | duties[] | – | invigilator scoped |
| AvailabilityMatrix / AvailabilityCell | rows, slots, value | matrix (≥640), list (mobile) | Available ✓ / Unavailable ✕ / Not set – (icon+text) |
| WorkloadBar | name, count, max | – | numeric label + pattern |
| ConflictBadge | type, message | – | – |
| RunMetaBar / ValidatorBadge | allocationId, engineVersion, hash, validated | – | validated ✓ / failed ✗ / pending |

## Allocation diagnostics
| Component | Props | Notes |
|---|---|---|
| WarningList / WarningItem | warnings[] (severity, constraint, why, affected[], actions[]) | see DESIGN_SYSTEM §5 |
| InfeasibilityReport | runMeta, violations[], actions[] | replaces results when infeasible |
| ConstraintCard | name, kind(hard/soft), explanation, metrics, affected | hard = locked chip "Always enforced" |
| RoomPicker / SeparationRuleEditor / RunSummaryPanel | – | S-08 |

## Seat map (see SEAT_MAP_SPEC.md)
| Component | Props | Notes |
|---|---|---|
| SeatMap | seats[], mode(edit/assign/view), zoom, selection, onSelect, onChange | grid `role="grid"`, virtualized >400 seats |
| SeatCell | id, row, col, state, accessible, label, selected | states per `seatEncoding` |
| SeatLegend | – | always visible or one tap away; lists all 7 states |
| SeatToolbar | tool, onToolChange | tools: Select, Block, Reserve, Accessible, Clear |
| SeatInspector | seat(s) | state, flags, reason (reserved), assignment (assign mode) |
| ZoomControls | zoom, onZoom, onFit | +, −, Fit, 100%; keyboard shortcuts |

## Auth / misc
AuthCard, PasswordChangeForm, ThemeToggle (light/dark/system), RoleGate (renders children only for allowed roles — never a disabled ghost), UnsavedChangesGuard, ViewToggle, Avatar, Menu, KeyboardHelp (lists seat-map shortcuts, opens with `?`).
