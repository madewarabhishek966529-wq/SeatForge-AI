# SeatForge API contract source (Role 02). Generates openapi.yaml, shared-types, RBAC matrix.
ROLES = ["ADMINISTRATOR", "EXAM_COORDINATOR", "INVIGILATOR", "VIEWER_AUDITOR"]
RK = {"A": "ADMINISTRATOR", "C": "EXAM_COORDINATOR", "I": "INVIGILATOR", "V": "VIEWER_AUDITOR"}

# ---------------- schema DSL ----------------
def R(n): return {"$ref": f"#/components/schemas/{n}"}
STR = {"type": "string"}
UUID = {"type": "string", "format": "uuid"}
DT = {"type": "string", "format": "date-time"}
DATE = {"type": "string", "format": "date"}
INT = {"type": "integer"}
BOOL = {"type": "boolean"}
def S(**kw): return {"type": "string", **kw}
def I(**kw): return {"type": "integer", **kw}
def A(x, **kw): return {"type": "array", "items": x, **kw}
def N(x): return {**x, "nullable": True} if "$ref" not in x else {"nullable": True, "allOf": [x]}
def O(req=(), **props): return {"type": "object", "required": list(req), "properties": props, "additionalProperties": False}
def E(*vals): return {"type": "string", "enum": list(vals)}
FREEFORM = {"type": "object", "additionalProperties": True}

def paged(item):
    return O(["items", "page", "pageSize", "total"], items=A(R(item)), page=I(minimum=1), pageSize=I(minimum=1, maximum=100), total=I(minimum=0))
def listof(item):
    return O(["items"], items=A(R(item)))

SCHEMAS = {}
def add(name, sch): SCHEMAS[name] = sch

# ---- enums
add("Role", E(*ROLES))
add("UserStatus", E("ACTIVE", "DEACTIVATED"))
add("SessionStatus", E("DRAFT", "ALLOCATED", "PUBLISHED", "ARCHIVED"))
add("ImportStatus", E("PREVIEW_READY", "COMMITTING", "COMMITTED", "CANCELLED", "EXPIRED", "FAILED"))
add("ImportFileType", E("CSV", "XLSX"))
add("ImportRuleCode", E("MISSING_REQUIRED", "INVALID_FORMAT", "UNKNOWN_SUBJECT_CODE", "INVALID_FLAG", "VALUE_TOO_LONG", "IMPORT_DUPLICATE_IN_FILE", "IMPORT_DUPLICATE_EXISTING"))
add("CandidateAllocationStatus", E("NOT_ALLOCATED", "SEATED_PREVIEW", "STALE_PREVIEW", "SEATED_PUBLISHED"))
add("SeatState", E("USABLE", "BLOCKED", "RESERVED", "ACCESSIBLE"))
add("RuleType", E("SAME_GROUP", "SAME_SUBJECT", "CANDIDATE_PAIR"))
add("RuleSeverity", E("HARD", "SOFT"))
add("ConfigIssueCode", E("CONFIG_NO_ELIGIBLE_ROOM", "CONFIG_UNKNOWN_CANDIDATE", "CONFIG_ROOM_NO_USABLE_SEATS", "CONFIG_RADIUS_OUT_OF_RANGE", "CONFIG_UNKNOWN_SUBJECT", "CONFIG_UNKNOWN_ROOM"))
add("RunStatus", E("QUEUED", "RUNNING", "SUCCEEDED", "INFEASIBLE", "FAILED", "CANCELLED"))
add("ValidationResultCode", E("PASS", "FAIL"))
add("HardRule", E("SINGLE_ASSIGNMENT", "USABLE_SEAT_ELIGIBLE_ROOM", "SINGLE_OCCUPANT", "CAPACITY_BLOCKED_SEATS", "SUBJECT_SESSION_RELEVANCE", "HARD_SEPARATION"))
add("InfeasibilityCause", E("INSUFFICIENT_SEATS", "NO_ELIGIBLE_ROOM", "SEPARATION_UNSATISFIABLE"))
add("WarningType", E("SOFT_SEPARATION_MISS", "ACCESSIBLE_SEAT_MISSED", "OCCUPANCY_IMBALANCE", "UNUSED_CAPACITY", "GROUP_CLUSTERING", "SUBJECT_CLUSTERING", "EXCLUDED_CANDIDATE"))
add("WarningSeverity", E("INFO", "WARN", "HIGH"))
add("VersionStatus", E("ACTIVE", "SUPERSEDED"))
add("PublishBlockReason", E("VALIDATOR_FAIL", "PLAN_STALE", "UNSEATED_CANDIDATES", "NO_ROSTER", "ROSTER_STALE", "ROSTER_CONFLICT", "ROSTER_SHORTFALL"))
add("StepState", E("NOT_STARTED", "IN_PROGRESS", "READY", "STALE", "FAILED", "INFEASIBLE"))
add("PublishState", E("NOT_PUBLISHED", "DRAFT_OPEN", "PUBLISHED"))
add("ExportType", E("SEATING_CHART", "CANDIDATE_LIST", "ROOM_SUMMARY", "INVIGILATOR_ROSTER", "ALLOCATION"))
add("ExportFormat", E("PDF", "CSV"))
add("AuditOutcome", E("SUCCESS", "DENIED", "FAILED"))
add("HealthState", E("ok", "degraded", "down"))

# ---- common
add("ErrorDetail", O(["message"], code=STR, message=STR, field=STR, path=STR, count=I(), entityIds=A(STR)))
add("ErrorEnvelope", O(["error"], error=O(["code", "message", "details", "requestId"], code=R("ErrorCode"), message=STR, details=A(R("ErrorDetail")), requestId=UUID)))
# ErrorCode enum injected in build from ERRORS

# ---- auth/users
add("User", O(["id", "email", "fullName", "role", "status", "mustChangePassword", "lockedUntil", "lastLoginAt", "createdAt", "updatedAt", "version"],
    id=UUID, email=S(format="email"), fullName=STR, role=R("Role"), status=R("UserStatus"), mustChangePassword=BOOL,
    lockedUntil=N(DT), lastLoginAt=N(DT), createdAt=DT, updatedAt=DT, version=I(minimum=1)))
add("CurrentUser", O(["id", "email", "fullName", "role", "mustChangePassword", "permissions"],
    id=UUID, email=S(format="email"), fullName=STR, role=R("Role"), mustChangePassword=BOOL,
    permissions=A(STR, description="operationIds this role may call (UI gating only; server enforces)")))
add("LoginRequest", O(["email", "password"], email=S(format="email", maxLength=254), password=S(maxLength=256)))
add("AuthSession", O(["user", "csrfToken", "idleTimeoutSeconds"], user=R("CurrentUser"), csrfToken=STR, idleTimeoutSeconds=I()))
add("ChangePasswordRequest", O(["currentPassword", "newPassword"], currentPassword=S(maxLength=256), newPassword=S(minLength=12, maxLength=256)))
add("CreateUserRequest", O(["email", "fullName", "role"], email=S(format="email", maxLength=254), fullName=S(minLength=1, maxLength=200), role=R("Role")))
add("CreateUserResponse", O(["user", "temporaryPassword"], user=R("User"), temporaryPassword=S(description="Shown once; user must change at first login")))
add("UpdateUserRequest", O([], fullName=S(minLength=1, maxLength=200), role=R("Role")))
add("InvigilatorSummary", O(["id", "fullName", "email"], id=UUID, fullName=STR, email=S(format="email")))
add("PagedUser", paged("User"))
add("InvigilatorList", listof("InvigilatorSummary"))

# ---- settings
add("SoftWeights", O(["spreadGroup", "spreadSubject", "balanceOccupancy", "minimiseUnusedCapacity", "accessiblePreference", "invigilatorBalance"],
    spreadGroup=I(minimum=0, maximum=100), spreadSubject=I(minimum=0, maximum=100), balanceOccupancy=I(minimum=0, maximum=100),
    minimiseUnusedCapacity=I(minimum=0, maximum=100), accessiblePreference=I(minimum=0, maximum=100), invigilatorBalance=I(minimum=0, maximum=100)))
add("PolicyDefaults", O(["separationRadius", "sameGroupSeverity", "sameSubjectSeverity", "seatsPerInvigilator", "maxDutiesPerDay", "minDutyGapMinutes", "occupancyBalanceTolerancePct", "softWeights"],
    separationRadius=I(minimum=1, maximum=3), sameGroupSeverity=R("RuleSeverity"), sameSubjectSeverity=R("RuleSeverity"),
    seatsPerInvigilator=I(minimum=1, maximum=500), maxDutiesPerDay=I(minimum=1, maximum=10), minDutyGapMinutes=I(minimum=0, maximum=480),
    occupancyBalanceTolerancePct=I(minimum=0, maximum=100), softWeights=R("SoftWeights")))
add("InstitutionSettingsInput", O(["institutionName", "timeZone", "policy"], institutionName=S(minLength=1, maxLength=200), timeZone=S(description="IANA zone, e.g. Asia/Kolkata"), policy=R("PolicyDefaults")))
add("InstitutionSettings", O(["institutionName", "timeZone", "policy", "version"], institutionName=STR, timeZone=STR, policy=R("PolicyDefaults"), version=I(minimum=1)))

# ---- sessions / subjects / dashboard
add("ExamSession", O(["id", "name", "examDate", "startsAt", "endsAt", "status", "activeVersionNumber", "draftVersionNumber", "candidateCount", "version", "createdAt", "updatedAt"],
    id=UUID, name=STR, examDate=DATE, startsAt=DT, endsAt=DT, status=R("SessionStatus"), activeVersionNumber=N(I()), draftVersionNumber=N(I()),
    candidateCount=I(minimum=0), version=I(minimum=1), createdAt=DT, updatedAt=DT))
add("CreateSessionRequest", O(["name", "startsAt", "endsAt"], name=S(minLength=1, maxLength=200), startsAt=DT, endsAt=DT))
add("UpdateSessionRequest", O([], name=S(minLength=1, maxLength=200), startsAt=DT, endsAt=DT))
add("PagedExamSession", paged("ExamSession"))
add("Subject", O(["id", "code", "name", "durationMinutes", "candidateCount", "version"], id=UUID, code=STR, name=STR, durationMinutes=I(minimum=1, maximum=480), candidateCount=I(minimum=0), version=I(minimum=1)))
add("CreateSubjectRequest", O(["code", "name", "durationMinutes"], code=S(minLength=1, maxLength=32, pattern="^[A-Za-z0-9_-]+$"), name=S(minLength=1, maxLength=200), durationMinutes=I(minimum=1, maximum=480)))
add("UpdateSubjectRequest", O([], name=S(minLength=1, maxLength=200), durationMinutes=I(minimum=1, maximum=480)))
add("SubjectList", listof("Subject"))
add("StepStatus", O(["state"], state=R("StepState"), runId=N(UUID)))
add("SessionPipeline", O(["sessionId", "name", "examDate", "status", "candidateCount", "roomsReady", "allocation", "roster", "publish", "activeVersionNumber"],
    sessionId=UUID, name=STR, examDate=DATE, status=R("SessionStatus"), candidateCount=I(), roomsReady=I(), allocation=R("StepStatus"), roster=R("StepStatus"), publish=R("PublishState"), activeVersionNumber=N(I())))
add("MyDuty", O(["sessionId", "sessionName", "versionNumber", "roomId", "roomName", "building", "startsAt", "endsAt", "candidateCount"],
    sessionId=UUID, sessionName=STR, versionNumber=I(), roomId=UUID, roomName=STR, building=STR, startsAt=DT, endsAt=DT, candidateCount=I()))
add("MyDutyList", listof("MyDuty"))
add("DashboardResponse", O(["sessions", "myDuties"], sessions=A(R("SessionPipeline")), myDuties=A(R("MyDuty"))))

# ---- import
add("ImportRowError", O(["rowNumber", "column", "code", "message"], rowNumber=I(minimum=1), column=N(STR), code=R("ImportRuleCode"), message=STR))
add("ImportRowPreview", O(["rowNumber", "candidateId", "fullName", "subjectCode", "group", "accessibilityNeeds", "email", "valid", "errors"],
    rowNumber=I(), candidateId=N(STR), fullName=N(STR), subjectCode=N(STR), group=N(STR), accessibilityNeeds=N(BOOL), email=N(STR), valid=BOOL, errors=A(R("ImportRowError"))))
add("ImportErrorSummaryItem", O(["code", "count"], code=R("ImportRuleCode"), count=I()))
add("ImportPreview", O(["importId", "sessionId", "fileName", "fileType", "status", "totalRows", "validRows", "invalidRows", "previewRows", "errorSummary", "createdAt", "expiresAt"],
    importId=UUID, sessionId=UUID, fileName=STR, fileType=R("ImportFileType"), status=R("ImportStatus"), totalRows=I(), validRows=I(), invalidRows=I(),
    previewRows=A(R("ImportRowPreview"), maxItems=50), errorSummary=A(R("ImportErrorSummaryItem")), createdAt=DT, expiresAt=DT))
add("CandidateImportUpload", O(["file"], file=S(format="binary", description="CSV (UTF-8) or XLSX, max 10 MB / 20,000 rows")))
add("PagedImportRowError", paged("ImportRowError"))
add("CommitImportRequest", O(["mode", "expectedValidRows"], mode=E("VALID_ROWS_ONLY"), expectedValidRows=I(minimum=0)))
add("CommitImportResult", O(["importId", "status", "importedCount", "skippedCount"], importId=UUID, status=R("ImportStatus"), importedCount=I(), skippedCount=I()))

# ---- candidates
add("Candidate", O(["id", "candidateId", "fullName", "subjectId", "subjectCode", "group", "accessibilityNeeds", "email", "allocationStatus", "version"],
    id=UUID, candidateId=STR, fullName=STR, subjectId=UUID, subjectCode=STR, group=N(STR), accessibilityNeeds=BOOL, email=N(STR), allocationStatus=R("CandidateAllocationStatus"), version=I(minimum=1)))
add("CreateCandidateRequest", O(["candidateId", "fullName", "subjectId"], candidateId=S(minLength=1, maxLength=64), fullName=S(minLength=1, maxLength=200), subjectId=UUID, group=S(maxLength=100), accessibilityNeeds=BOOL, email=S(maxLength=254)))
add("UpdateCandidateRequest", O([], fullName=S(minLength=1, maxLength=200), subjectId=UUID, group=N(S(maxLength=100)), accessibilityNeeds=BOOL, email=N(S(maxLength=254))))
add("PagedCandidate", paged("Candidate"))

# ---- rooms / seat maps
add("Room", O(["id", "name", "building", "rows", "columns", "capacity", "usableSeats", "blockedSeats", "reservedSeats", "accessibleSeats", "inUse", "version", "seatMapVersion"],
    id=UUID, name=STR, building=STR, rows=I(minimum=1, maximum=50), columns=I(minimum=1, maximum=50), capacity=I(), usableSeats=I(), blockedSeats=I(), reservedSeats=I(), accessibleSeats=I(),
    inUse=S(description="") if False else BOOL, version=I(minimum=1), seatMapVersion=I(minimum=1)))
add("CreateRoomRequest", O(["name", "building", "rows", "columns"], name=S(minLength=1, maxLength=100), building=S(minLength=1, maxLength=100), rows=I(minimum=1, maximum=50), columns=I(minimum=1, maximum=50)))
add("UpdateRoomRequest", O([], name=S(minLength=1, maxLength=100), building=S(minLength=1, maxLength=100), rows=I(minimum=1, maximum=50), columns=I(minimum=1, maximum=50)))
add("PagedRoom", paged("Room"))
add("SeatOverride", O(["row", "column", "state"], row=I(minimum=1, maximum=50), column=I(minimum=1, maximum=50), state=R("SeatState")))
add("SeatMap", O(["roomId", "rows", "columns", "seats", "usableCount", "version"], roomId=UUID, rows=I(), columns=I(), seats=A(R("SeatOverride"), description="Non-USABLE seats only; all others are USABLE"), usableCount=I(), version=I(minimum=1)))
add("PutSeatMapRequest", O(["seats"], seats=A(R("SeatOverride"), maxItems=2500)))

# ---- allocation config
add("SeparationRule", O(["type", "severity", "radius"], id=UUID, type=R("RuleType"), severity=R("RuleSeverity"), radius=I(minimum=1, maximum=3), candidateIdA=N(STR), candidateIdB=N(STR)))
add("SubjectRoomMapping", O(["subjectId", "roomIds"], subjectId=UUID, roomIds=A(UUID)))
add("AllocationConfig", O(["sessionId", "subjectRooms", "rules", "weights", "version", "updatedAt"], sessionId=UUID, subjectRooms=A(R("SubjectRoomMapping")), rules=A(R("SeparationRule")), weights=R("SoftWeights"), version=I(minimum=1), updatedAt=DT))
add("PutAllocationConfigRequest", O(["subjectRooms", "rules", "weights"], subjectRooms=A(R("SubjectRoomMapping")), rules=A(R("SeparationRule"), maxItems=1000), weights=R("SoftWeights")))
add("ConfigIssue", O(["code", "message"], code=R("ConfigIssueCode"), message=STR, subjectId=UUID, roomId=UUID, ruleId=UUID))
add("ConfigValidationResult", O(["valid", "issues"], valid=BOOL, issues=A(R("ConfigIssue"))))

# ---- runs
add("StartAllocationRunRequest", O(["configVersion"], configVersion=I(minimum=1)))
add("ValidationSummary", O(["result", "validatorVersion", "checkedAt", "violationCount"], result=R("ValidationResultCode"), validatorVersion=STR, checkedAt=DT, violationCount=I()))
add("ObjectiveScores", O(["total", "spreadGroup", "spreadSubject", "balanceOccupancy", "minimiseUnusedCapacity", "accessiblePreference", "invigilatorBalance"],
    total=I(), spreadGroup=I(), spreadSubject=I(), balanceOccupancy=I(), minimiseUnusedCapacity=I(), accessiblePreference=I(), invigilatorBalance=I()))
add("Shortfall", O(["required", "available", "shortfall"], subjectId=N(UUID), roomId=N(UUID), required=I(), available=I(), shortfall=I()))
add("Infeasibility", O(["causes", "totalShortfall", "shortfalls", "blockingRuleIds", "explanation", "suggestions"], causes=A(R("InfeasibilityCause")), totalShortfall=I(), shortfalls=A(R("Shortfall")), blockingRuleIds=A(UUID), explanation=STR, suggestions=A(STR)))
add("RunFailure", O(["code", "message"], code=STR, message=STR))
add("AllocationRun", O(["id", "sessionId", "status", "stale", "configVersion", "snapshotHash", "engineVersion", "outputHash", "validation", "scores", "assignedCount", "unassignedCount", "warningCount", "infeasibility", "failure", "requestedBy", "queuedAt", "startedAt", "finishedAt", "durationMs"],
    id=UUID, sessionId=UUID, status=R("RunStatus"), stale=BOOL, configVersion=I(), snapshotHash=N(S(pattern="^[a-f0-9]{64}$")), engineVersion=N(STR), outputHash=N(S(pattern="^[a-f0-9]{64}$")),
    validation=N(R("ValidationSummary")), scores=N(R("ObjectiveScores")), assignedCount=I(), unassignedCount=I(), warningCount=I(), infeasibility=N(R("Infeasibility")), failure=N(R("RunFailure")),
    requestedBy=UUID, queuedAt=DT, startedAt=N(DT), finishedAt=N(DT), durationMs=N(I())))
add("PagedAllocationRun", paged("AllocationRun"))
add("Assignment", O(["candidateId", "candidateName", "subjectCode", "roomId", "roomName", "row", "column", "accessibleSeat"], candidateId=STR, candidateName=STR, subjectCode=STR, roomId=UUID, roomName=STR, row=I(), column=I(), accessibleSeat=BOOL))
add("PagedAssignment", paged("Assignment"))
add("Warning", O(["type", "severity", "message", "candidateIds", "roomId"], type=R("WarningType"), severity=R("WarningSeverity"), message=STR, candidateIds=A(STR), roomId=N(UUID)))
add("PagedWarning", paged("Warning"))
add("Violation", O(["rule", "message", "candidateIds", "roomId"], rule=R("HardRule"), message=STR, candidateIds=A(STR), roomId=N(UUID), row=I(), column=I()))
add("ValidationResult", O(["summary", "violations", "truncated"], summary=R("ValidationSummary"), violations=A(R("Violation"), maxItems=1000), truncated=BOOL))

# ---- availability / roster
add("AvailabilityWindow", O(["id", "userId", "userName", "startsAt", "endsAt", "version"], id=UUID, userId=UUID, userName=STR, startsAt=DT, endsAt=DT, version=I(minimum=1)))
add("CreateAvailabilityRequest", O(["startsAt", "endsAt"], userId=UUID, startsAt=DT, endsAt=DT))
add("UpdateAvailabilityRequest", O([], startsAt=DT, endsAt=DT))
add("PagedAvailabilityWindow", paged("AvailabilityWindow"))
add("StartRosterRunRequest", O(["allocationRunId"], allocationRunId=UUID))
add("RosterDuty", O(["id", "invigilatorId", "invigilatorName", "roomId", "roomName", "startsAt", "endsAt", "manual"], id=UUID, invigilatorId=UUID, invigilatorName=STR, roomId=UUID, roomName=STR, startsAt=DT, endsAt=DT, manual=BOOL))
add("RosterShortfall", O(["roomId", "roomName", "required", "assigned", "shortfall"], roomId=UUID, roomName=STR, required=I(), assigned=I(), shortfall=I()))
add("DutyCount", O(["invigilatorId", "invigilatorName", "duties"], invigilatorId=UUID, invigilatorName=STR, duties=I()))
add("RosterStats", O(["dutyCounts", "maxDuties", "minDuties", "spread"], dutyCounts=A(R("DutyCount")), maxDuties=I(), minDuties=I(), spread=I()))
add("RosterRun", O(["id", "sessionId", "allocationRunId", "status", "stale", "snapshotHash", "engineVersion", "outputHash", "manuallyAdjusted", "validation", "duties", "shortfalls", "stats", "failure", "requestedBy", "queuedAt", "startedAt", "finishedAt"],
    id=UUID, sessionId=UUID, allocationRunId=UUID, status=R("RunStatus"), stale=BOOL, snapshotHash=N(STR), engineVersion=N(STR), outputHash=N(STR), manuallyAdjusted=BOOL,
    validation=N(R("ValidationSummary")), duties=A(R("RosterDuty")), shortfalls=A(R("RosterShortfall")), stats=N(R("RosterStats")), failure=N(R("RunFailure")),
    requestedBy=UUID, queuedAt=DT, startedAt=N(DT), finishedAt=N(DT)))
add("PagedRosterRun", paged("RosterRun"))
add("AddRosterDutyRequest", O(["invigilatorId", "roomId"], invigilatorId=UUID, roomId=UUID))

# ---- publish
add("UserRef", O(["id", "fullName"], id=UUID, fullName=STR))
add("PublishRequest", O(["allocationRunId", "rosterRunId"], allocationRunId=UUID, rosterRunId=UUID, notes=S(maxLength=500)))
add("PlanVersion", O(["sessionId", "versionNumber", "status", "planHash", "snapshotHash", "allocationOutputHash", "rosterOutputHash", "engineVersion", "validatorResult", "publishedBy", "publishedAt", "notes", "candidateCount", "roomCount", "warningCount", "scores"],
    sessionId=UUID, versionNumber=I(minimum=1), status=R("VersionStatus"), planHash=STR, snapshotHash=STR, allocationOutputHash=STR, rosterOutputHash=STR, engineVersion=STR,
    validatorResult=R("ValidationResultCode"), publishedBy=R("UserRef"), publishedAt=DT, notes=N(STR), candidateCount=I(), roomCount=I(), warningCount=I(), scores=R("ObjectiveScores")))
add("PlanVersionList", listof("PlanVersion"))
add("PagedPlanVersionAssignment", paged("Assignment"))
add("VersionRoster", O(["versionNumber", "duties"], versionNumber=I(), duties=A(R("RosterDuty"))))
add("DraftInfo", O(["sessionId", "draftNumber", "basedOnVersionNumber", "createdAt", "createdBy"], sessionId=UUID, draftNumber=I(), basedOnVersionNumber=I(), createdAt=DT, createdBy=R("UserRef")))
add("Occupant", O(["candidateId", "fullName", "subjectCode", "group"], candidateId=STR, fullName=STR, subjectCode=STR, group=N(STR)))
add("SeatPlanCell", O(["row", "column", "state", "occupant"], row=I(), column=I(), state=R("SeatState"), occupant=N(R("Occupant"))))
add("RoomPlan", O(["versionNumber", "roomId", "roomName", "building", "rows", "columns", "seats", "duties"], versionNumber=I(), roomId=UUID, roomName=STR, building=STR, rows=I(), columns=I(), seats=A(R("SeatPlanCell")), duties=A(R("RosterDuty"))))

# ---- audit / health
add("AuditEntry", O(["id", "occurredAt", "actorId", "actorName", "actorRole", "action", "entityType", "entityId", "sessionId", "requestId", "outcome", "before", "after"],
    id=UUID, occurredAt=DT, actorId=N(UUID), actorName=N(STR), actorRole=N(R("Role")), action=S(description="entity.verb, e.g. candidate.update"), entityType=STR, entityId=N(STR), sessionId=N(UUID), requestId=UUID, outcome=R("AuditOutcome"), before=N(FREEFORM), after=N(FREEFORM)))
add("PagedAuditEntry", paged("AuditEntry"))
add("HealthStatus", O(["status", "version", "engineVersion", "database"], status=R("HealthState"), version=STR, engineVersion=STR, database=R("HealthState")))

# ---------------- error registry: code -> (http status, meaning) ----------------
ERRORS = {
 "AUTH_REQUIRED": (401, "No valid session cookie"),
 "AUTH_SESSION_EXPIRED": (401, "Session idle > 30 min or revoked"),
 "AUTH_INVALID_CREDENTIALS": (401, "Wrong email or password (identical for unknown email)"),
 "AUTH_ACCOUNT_LOCKED": (423, "5 failures in 15 min; locked 15 min"),
 "AUTH_ACCOUNT_DISABLED": (403, "Account deactivated"),
 "AUTH_PASSWORD_POLICY": (422, "Password shorter than 12 characters or equals current"),
 "AUTH_PASSWORD_CHANGE_REQUIRED": (403, "mustChangePassword is true; only changePassword, getCurrentUser, logout allowed"),
 "CSRF_TOKEN_INVALID": (403, "Missing or wrong X-CSRF-Token on a state-changing call"),
 "FORBIDDEN": (403, "Role lacks permission or record is out of scope"),
 "NOT_FOUND": (404, "Resource missing or hidden from this role"),
 "VALIDATION_FAILED": (422, "Request body or query failed schema or business validation"),
 "VERSION_CONFLICT": (409, "If-Match version is stale"),
 "PRECONDITION_REQUIRED": (428, "If-Match header missing"),
 "IDEMPOTENCY_KEY_REQUIRED": (400, "Idempotency-Key header missing"),
 "IDEMPOTENCY_KEY_REUSED": (422, "Idempotency-Key reused with a different request"),
 "RATE_LIMITED": (429, "Too many requests"),
 "INTERNAL_ERROR": (500, "Unexpected server error"),
 "USER_EMAIL_EXISTS": (409, "Email already registered"),
 "LAST_ADMIN": (409, "Would remove the last active Administrator"),
 "SESSION_DUPLICATE": (409, "Same name and date already exists"),
 "SESSION_ARCHIVED": (409, "Session is ARCHIVED and read-only"),
 "SESSION_PUBLISHED_LOCKED": (409, "Session has an ACTIVE version and no open draft; start a draft first"),
 "SUBJECT_CODE_EXISTS": (409, "Subject code already used in the session"),
 "SUBJECT_IN_USE": (409, "Subject has candidates or config references"),
 "IMPORT_EMPTY": (422, "File is empty or header-only"),
 "IMPORT_MALFORMED": (422, "Missing headers, bad encoding, corrupt or unsupported file"),
 "IMPORT_TOO_LARGE": (413, "File over 10 MB or 20,000 rows"),
 "IMPORT_NOT_COMMITTABLE": (409, "Import already committed, cancelled, expired or has 0 valid rows"),
 "IMPORT_COMMIT_FAILED": (500, "Commit transaction failed; nothing persisted"),
 "CANDIDATE_ID_EXISTS": (409, "candidateId already exists in the session"),
 "CANDIDATE_PUBLISHED": (409, "Candidate is part of an ACTIVE version; start a draft"),
 "ROOM_DUPLICATE": (409, "Room name already used in that building"),
 "ROOM_IN_USE": (409, "Room is referenced by a published plan or active config"),
 "CONFIG_NO_ELIGIBLE_ROOM": (422, "A subject with candidates has no eligible room"),
 "CONFIG_INVALID": (422, "Configuration has other blocking issues"),
 "ALLOCATION_IN_PROGRESS": (409, "Another allocation or roster operation holds the session lease"),
 "PUBLISH_IN_PROGRESS": (409, "A publish holds the session lease"),
 "STALE_SNAPSHOT": (409, "Inputs changed since the run; run again"),
 "RUN_NOT_USABLE": (409, "Run is not SUCCEEDED or is STALE"),
 "RUN_NOT_CANCELLABLE": (409, "Run already finished"),
 "AVAILABILITY_OVERLAP": (422, "Window overlaps another window of the same person"),
 "ROSTER_PREREQUISITE_MISSING": (409, "No usable allocation run for the roster"),
 "ROSTER_CONFLICT": (409, "Duty would double-book, overlap, or exceed availability or limits"),
 "PUBLISH_BLOCKED": (409, "Publish gate failed; details list PublishBlockReason codes"),
 "PUBLISH_FAILED": (500, "Publish transaction failed; previous version unchanged"),
 "DRAFT_EXISTS": (409, "A draft is already open"),
 "NO_DRAFT": (409, "No open draft"),
 "EXPORT_FORMAT_UNSUPPORTED": (422, "Export type does not offer that format"),
 "EXPORT_GENERATION_FAILED": (500, "Export could not be generated"),
}

# ---------------- operations ----------------
# fields: id, m, p, tag, sum, roles, req, resp, ok, errs, q (query params), ifm, idem, kind, desc
def roles(spec="", **kw):
    d = {r: "-" for r in ROLES}
    for ch in spec: d[RK[ch]] = "Y"
    for k, v in kw.items(): d[RK[k]] = v
    return d

PUBLIC = "PUBLIC"
OPS = []
def op(id, m, p, tag, sum, rl, req=None, resp=None, ok=200, errs=(), q=(), ifm=False, idem=False, kind="json", rkind="json", desc=None, status_note=None):
    OPS.append(dict(id=id, m=m, p=p, tag=tag, sum=sum, roles=rl, req=req, resp=resp, ok=ok, errs=list(errs), q=list(q), ifm=ifm, idem=idem, kind=kind, rkind=rkind, desc=desc))

ALL = "ACIV"
# Auth / system
op("login", "POST", "/auth/login", "Auth", "Log in with email and password", PUBLIC, req="LoginRequest", resp="AuthSession", errs=["AUTH_INVALID_CREDENTIALS", "AUTH_ACCOUNT_LOCKED", "AUTH_ACCOUNT_DISABLED"], desc="Sets HttpOnly cookie sf_session and returns the CSRF token. Failures are counted per account.")
op("logout", "POST", "/auth/logout", "Auth", "End the session", roles(ALL), ok=204)
op("getCurrentUser", "GET", "/auth/me", "Auth", "Current user, permissions and CSRF token refresh", roles(ALL), resp="CurrentUser")
op("changePassword", "POST", "/auth/password", "Auth", "Change own password (also first-login change)", roles(ALL), req="ChangePasswordRequest", ok=204, errs=["AUTH_INVALID_CREDENTIALS", "AUTH_PASSWORD_POLICY"])
op("getHealth", "GET", "/health", "System", "Liveness and readiness", PUBLIC, resp="HealthStatus")
# Users / settings
op("listUsers", "GET", "/users", "Users", "List users", roles("A"), resp="PagedUser", q=["page", "pageSize", "sort", "role", "status", "q"])
op("createUser", "POST", "/users", "Users", "Create a user (returns one-time temporary password)", roles("A"), req="CreateUserRequest", resp="CreateUserResponse", ok=201, errs=["USER_EMAIL_EXISTS"])
op("getUser", "GET", "/users/{userId}", "Users", "Get a user", roles("A"), resp="User")
op("updateUser", "PATCH", "/users/{userId}", "Users", "Change name or role", roles("A"), req="UpdateUserRequest", resp="User", ifm=True, errs=["LAST_ADMIN"])
op("deactivateUser", "POST", "/users/{userId}/deactivate", "Users", "Deactivate; sessions revoked immediately", roles("A"), resp="User", ifm=True, errs=["LAST_ADMIN"])
op("reactivateUser", "POST", "/users/{userId}/reactivate", "Users", "Reactivate a deactivated user", roles("A"), resp="User", ifm=True)
op("listInvigilators", "GET", "/invigilators", "Users", "Active invigilators (for availability and roster screens)", roles("AC"), resp="InvigilatorList")
op("getInstitutionSettings", "GET", "/settings/institution", "Settings", "Institution name, time zone and policy defaults", roles("AC"), resp="InstitutionSettings")
op("updateInstitutionSettings", "PUT", "/settings/institution", "Settings", "Replace institution settings; applies to new runs only", roles("A"), req="InstitutionSettingsInput", resp="InstitutionSettings", ifm=True)
# Sessions
SESS = "sessionId"
op("listSessions", "GET", "/sessions", "Sessions", "List exam sessions", roles("AC", V="pub"), resp="PagedExamSession", q=["page", "pageSize", "sort", "status", "q"])
op("createSession", "POST", "/sessions", "Sessions", "Create a session (status DRAFT)", roles("AC"), req="CreateSessionRequest", resp="ExamSession", ok=201, errs=["SESSION_DUPLICATE"])
op("getSession", "GET", "/sessions/{sessionId}", "Sessions", "Get a session", roles("AC", V="pub"), resp="ExamSession")
op("updateSession", "PATCH", "/sessions/{sessionId}", "Sessions", "Update name or times", roles("AC"), req="UpdateSessionRequest", resp="ExamSession", ifm=True, errs=["SESSION_DUPLICATE", "SESSION_ARCHIVED", "SESSION_PUBLISHED_LOCKED"])
op("archiveSession", "POST", "/sessions/{sessionId}/archive", "Sessions", "Archive (terminal, read-only)", roles("AC"), resp="ExamSession", ifm=True, errs=["SESSION_ARCHIVED"])
op("getSessionPipeline", "GET", "/sessions/{sessionId}/pipeline", "Sessions", "Pipeline status of one session", roles("AC"), resp="SessionPipeline")
op("getDashboard", "GET", "/dashboard", "Sessions", "Role-scoped dashboard (S-02)", roles(ALL), resp="DashboardResponse", desc="Administrator/Coordinator: all sessions. Viewer/Auditor: sessions with an ACTIVE version. Invigilator: only myDuties.")
op("listSubjects", "GET", "/sessions/{sessionId}/subjects", "Sessions", "List subjects", roles("AC", V="pub"), resp="SubjectList")
op("createSubject", "POST", "/sessions/{sessionId}/subjects", "Sessions", "Add a subject", roles("AC"), req="CreateSubjectRequest", resp="Subject", ok=201, errs=["SUBJECT_CODE_EXISTS", "SESSION_ARCHIVED", "SESSION_PUBLISHED_LOCKED"])
op("updateSubject", "PATCH", "/sessions/{sessionId}/subjects/{subjectId}", "Sessions", "Update a subject", roles("AC"), req="UpdateSubjectRequest", resp="Subject", ifm=True, errs=["SESSION_ARCHIVED", "SESSION_PUBLISHED_LOCKED"])
op("deleteSubject", "DELETE", "/sessions/{sessionId}/subjects/{subjectId}", "Sessions", "Delete an unused subject", roles("AC"), ok=204, ifm=True, errs=["SUBJECT_IN_USE", "SESSION_ARCHIVED", "SESSION_PUBLISHED_LOCKED"])
# Import
IMP = ["SESSION_ARCHIVED", "SESSION_PUBLISHED_LOCKED"]
op("createCandidateImport", "POST", "/sessions/{sessionId}/candidate-imports", "Candidates", "Upload a file and get a preview (nothing persisted)", roles("C"), req="CandidateImportUpload", resp="ImportPreview", ok=201, kind="multipart", errs=["IMPORT_EMPTY", "IMPORT_MALFORMED", "IMPORT_TOO_LARGE"] + IMP)
op("getCandidateImport", "GET", "/sessions/{sessionId}/candidate-imports/{importId}", "Candidates", "Get preview and counts", roles("C"), resp="ImportPreview")
op("listCandidateImportErrors", "GET", "/sessions/{sessionId}/candidate-imports/{importId}/errors", "Candidates", "Row errors, paged", roles("C"), resp="PagedImportRowError", q=["page", "pageSize"])
op("downloadCandidateImportErrorReport", "GET", "/sessions/{sessionId}/candidate-imports/{importId}/error-report", "Candidates", "Error report as CSV (row, column, code, message)", roles("C"), rkind="csv")
op("commitCandidateImport", "POST", "/sessions/{sessionId}/candidate-imports/{importId}/commit", "Candidates", "Commit valid rows atomically", roles("C"), req="CommitImportRequest", resp="CommitImportResult", idem=True, errs=["IMPORT_NOT_COMMITTABLE", "IMPORT_COMMIT_FAILED"] + IMP)
op("cancelCandidateImport", "DELETE", "/sessions/{sessionId}/candidate-imports/{importId}", "Candidates", "Cancel preview and delete the temporary upload", roles("C"), ok=204)
# Candidates
op("listCandidates", "GET", "/sessions/{sessionId}/candidates", "Candidates", "Search and filter candidates", roles("AC"), resp="PagedCandidate", q=["page", "pageSize", "sort", "q", "subjectId", "group", "accessibilityNeeds", "allocationStatus"])
op("createCandidate", "POST", "/sessions/{sessionId}/candidates", "Candidates", "Add one candidate", roles("C"), req="CreateCandidateRequest", resp="Candidate", ok=201, errs=["CANDIDATE_ID_EXISTS"] + IMP)
op("getCandidate", "GET", "/sessions/{sessionId}/candidates/{candidateId}", "Candidates", "Get one candidate", roles("AC"), resp="Candidate")
op("updateCandidate", "PATCH", "/sessions/{sessionId}/candidates/{candidateId}", "Candidates", "Edit a candidate (marks runs STALE)", roles("C"), req="UpdateCandidateRequest", resp="Candidate", ifm=True, errs=["CANDIDATE_PUBLISHED"] + IMP)
op("deleteCandidate", "DELETE", "/sessions/{sessionId}/candidates/{candidateId}", "Candidates", "Remove a candidate (marks runs STALE)", roles("C"), ok=204, ifm=True, errs=["CANDIDATE_PUBLISHED"] + IMP)
# Rooms
op("listRooms", "GET", "/rooms", "Rooms", "List rooms", roles("AC"), resp="PagedRoom", q=["page", "pageSize", "sort", "q", "building"])
op("createRoom", "POST", "/rooms", "Rooms", "Create a room", roles("A"), req="CreateRoomRequest", resp="Room", ok=201, errs=["ROOM_DUPLICATE"])
op("getRoom", "GET", "/rooms/{roomId}", "Rooms", "Get a room", roles("AC"), resp="Room")
op("updateRoom", "PATCH", "/rooms/{roomId}", "Rooms", "Update a room; changing dimensions resets the seat map", roles("A"), req="UpdateRoomRequest", resp="Room", ifm=True, errs=["ROOM_DUPLICATE", "ROOM_IN_USE"])
op("deleteRoom", "DELETE", "/rooms/{roomId}", "Rooms", "Delete an unused room", roles("A"), ok=204, ifm=True, errs=["ROOM_IN_USE"])
op("getSeatMap", "GET", "/rooms/{roomId}/seat-map", "Rooms", "Get the seat map", roles("AC"), resp="SeatMap")
op("putSeatMap", "PUT", "/rooms/{roomId}/seat-map", "Rooms", "Replace seat states; marks affected non-published runs STALE", roles("AC"), req="PutSeatMapRequest", resp="SeatMap", ifm=True)
# Allocation config
op("getAllocationConfig", "GET", "/sessions/{sessionId}/allocation-config", "Allocation", "Get eligibility, rules and weights", roles("AC"), resp="AllocationConfig")
op("putAllocationConfig", "PUT", "/sessions/{sessionId}/allocation-config", "Allocation", "Replace configuration; marks runs STALE", roles("C"), req="PutAllocationConfigRequest", resp="AllocationConfig", ifm=True, errs=IMP)
op("validateAllocationConfig", "POST", "/sessions/{sessionId}/allocation-config/validation", "Allocation", "Check configuration without running", roles("C"), resp="ConfigValidationResult")
# Runs
op("startAllocationRun", "POST", "/sessions/{sessionId}/allocation-runs", "Allocation", "Queue an allocation preview", roles("C"), req="StartAllocationRunRequest", resp="AllocationRun", ok=202, idem=True,
   errs=["ALLOCATION_IN_PROGRESS", "PUBLISH_IN_PROGRESS", "CONFIG_NO_ELIGIBLE_ROOM", "CONFIG_INVALID", "VERSION_CONFLICT"] + IMP)
op("listAllocationRuns", "GET", "/sessions/{sessionId}/allocation-runs", "Allocation", "List runs, newest first", roles("AC"), resp="PagedAllocationRun", q=["page", "pageSize", "status"])
op("getAllocationRun", "GET", "/sessions/{sessionId}/allocation-runs/{runId}", "Allocation", "Run status, scores, validation, infeasibility", roles("AC"), resp="AllocationRun")
op("cancelAllocationRun", "POST", "/sessions/{sessionId}/allocation-runs/{runId}/cancel", "Allocation", "Cancel a queued or running run", roles("C"), resp="AllocationRun", errs=["RUN_NOT_CANCELLABLE"])
op("listAllocationRunAssignments", "GET", "/sessions/{sessionId}/allocation-runs/{runId}/assignments", "Allocation", "Assignments of a run", roles("AC"), resp="PagedAssignment", q=["page", "pageSize", "roomId", "subjectId", "q"])
op("listAllocationRunWarnings", "GET", "/sessions/{sessionId}/allocation-runs/{runId}/warnings", "Allocation", "Soft-constraint warnings", roles("AC"), resp="PagedWarning", q=["page", "pageSize", "type", "severity"])
op("getAllocationRunValidation", "GET", "/sessions/{sessionId}/allocation-runs/{runId}/validation", "Allocation", "Independent validator result", roles("AC"), resp="ValidationResult")
# Availability
op("listAvailabilityWindows", "GET", "/availability", "Roster", "List availability windows", roles("C", I="own"), resp="PagedAvailabilityWindow", q=["page", "pageSize", "userId", "from", "to"])
op("createAvailabilityWindow", "POST", "/availability", "Roster", "Add an availability window", roles("C", I="own"), req="CreateAvailabilityRequest", resp="AvailabilityWindow", ok=201, errs=["AVAILABILITY_OVERLAP"])
op("updateAvailabilityWindow", "PATCH", "/availability/{windowId}", "Roster", "Change a window", roles("C", I="own"), req="UpdateAvailabilityRequest", resp="AvailabilityWindow", ifm=True, errs=["AVAILABILITY_OVERLAP"])
op("deleteAvailabilityWindow", "DELETE", "/availability/{windowId}", "Roster", "Delete a window", roles("C", I="own"), ok=204, ifm=True)
# Roster
op("startRosterRun", "POST", "/sessions/{sessionId}/roster-runs", "Roster", "Queue roster generation for a usable allocation run", roles("C"), req="StartRosterRunRequest", resp="RosterRun", ok=202, idem=True,
   errs=["ALLOCATION_IN_PROGRESS", "PUBLISH_IN_PROGRESS", "ROSTER_PREREQUISITE_MISSING", "RUN_NOT_USABLE"] + IMP)
op("listRosterRuns", "GET", "/sessions/{sessionId}/roster-runs", "Roster", "List roster runs", roles("AC"), resp="PagedRosterRun", q=["page", "pageSize", "status"])
op("getRosterRun", "GET", "/sessions/{sessionId}/roster-runs/{rosterRunId}", "Roster", "Roster, shortfalls, workload", roles("AC"), resp="RosterRun")
op("cancelRosterRun", "POST", "/sessions/{sessionId}/roster-runs/{rosterRunId}/cancel", "Roster", "Cancel a queued or running roster run", roles("C"), resp="RosterRun", errs=["RUN_NOT_CANCELLABLE"])
op("addRosterDuty", "POST", "/sessions/{sessionId}/roster-runs/{rosterRunId}/duties", "Roster", "Manually add a duty (validated)", roles("C"), req="AddRosterDutyRequest", resp="RosterRun", ok=201, errs=["ROSTER_CONFLICT", "ALLOCATION_IN_PROGRESS"] + IMP)
op("removeRosterDuty", "DELETE", "/sessions/{sessionId}/roster-runs/{rosterRunId}/duties/{dutyId}", "Roster", "Remove a duty", roles("C"), ok=204, errs=["ALLOCATION_IN_PROGRESS"] + IMP)
# Publish
op("publishPlan", "POST", "/sessions/{sessionId}/versions", "Publish", "Publish an immutable version", roles("C"), req="PublishRequest", resp="PlanVersion", ok=201, idem=True,
   errs=["PUBLISH_BLOCKED", "PUBLISH_IN_PROGRESS", "ALLOCATION_IN_PROGRESS", "STALE_SNAPSHOT", "PUBLISH_FAILED", "SESSION_ARCHIVED", "SESSION_PUBLISHED_LOCKED"])
op("listPlanVersions", "GET", "/sessions/{sessionId}/versions", "Publish", "Version history", roles("AC", V="pub"), resp="PlanVersionList")
op("getPlanVersion", "GET", "/sessions/{sessionId}/versions/{versionNumber}", "Publish", "One version", roles("AC", V="pub"), resp="PlanVersion")
op("listVersionAssignments", "GET", "/sessions/{sessionId}/versions/{versionNumber}/assignments", "Publish", "Assignments of a version", roles("AC", V="pub"), resp="PagedPlanVersionAssignment", q=["page", "pageSize", "roomId", "subjectId", "q"])
op("getVersionRoster", "GET", "/sessions/{sessionId}/versions/{versionNumber}/roster", "Publish", "Roster of a version", roles("AC", V="pub"), resp="VersionRoster")
op("getVersionRoomPlan", "GET", "/sessions/{sessionId}/versions/{versionNumber}/rooms/{roomId}", "Publish", "Seat grid with occupants for one room", roles("AC", I="own", V="pub"), resp="RoomPlan")
op("startDraftVersion", "POST", "/sessions/{sessionId}/drafts", "Publish", "Open draft N+1 from the ACTIVE version", roles("C"), resp="DraftInfo", ok=201, errs=["DRAFT_EXISTS", "SESSION_ARCHIVED"])
op("getDraftVersion", "GET", "/sessions/{sessionId}/drafts", "Publish", "Get the open draft", roles("AC"), resp="DraftInfo", errs=["NO_DRAFT"])
op("discardDraftVersion", "DELETE", "/sessions/{sessionId}/drafts", "Publish", "Discard the draft and restore working data from ACTIVE", roles("C"), ok=204, errs=["NO_DRAFT", "ALLOCATION_IN_PROGRESS"])
op("listMyDuties", "GET", "/me/duties", "Publish", "Own duties from ACTIVE versions", roles(I="Y"), resp="MyDutyList")
# Exports
op("downloadVersionExport", "GET", "/sessions/{sessionId}/versions/{versionNumber}/exports/{exportType}", "Exports", "Download a PDF or CSV of a published version", roles("AC", I="own", V="pub"), rkind="file", q=["format"], errs=["EXPORT_FORMAT_UNSUPPORTED", "EXPORT_GENERATION_FAILED"],
   desc="Allowed combinations: SEATING_CHART pdf; CANDIDATE_LIST pdf,csv; ROOM_SUMMARY pdf,csv; INVIGILATOR_ROSTER pdf,csv; ALLOCATION csv. Invigilators may only fetch INVIGILATOR_ROSTER, filtered to their duties.")
op("downloadDraftExport", "GET", "/sessions/{sessionId}/allocation-runs/{runId}/exports/{exportType}", "Exports", "Download a DRAFT-watermarked export of an unpublished run", roles("C"), rkind="file", q=["format", "rosterRunId"], errs=["EXPORT_FORMAT_UNSUPPORTED", "EXPORT_GENERATION_FAILED", "RUN_NOT_USABLE"])
# Audit
op("listAuditEntries", "GET", "/audit-entries", "Audit", "Search the audit log", roles("A", V="Y"), resp="PagedAuditEntry", q=["page", "pageSize", "actorId", "action", "entityType", "entityId", "sessionId", "outcome", "from", "to"])
op("exportAuditEntries", "GET", "/audit-entries/export", "Audit", "Export filtered audit entries as CSV", roles("A", V="Y"), rkind="csv", q=["actorId", "action", "entityType", "entityId", "sessionId", "outcome", "from", "to"])

# Audit action names: entity.verb derived from operationId unless overridden
AUDIT_OVERRIDE = {"login": "auth.login", "logout": "auth.logout", "changePassword": "auth.password_change"}
