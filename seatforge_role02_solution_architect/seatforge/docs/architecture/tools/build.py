import os, re, json, copy, hashlib, yaml
from spec import *

ROOT = "/home/claude/seatforge"
ARCH = f"{ROOT}/docs/architecture"
ST = f"{ROOT}/packages/shared-types"
for d in (ARCH, f"{ARCH}/adr", f"{ARCH}/tools", f"{ST}/src"): os.makedirs(d, exist_ok=True)

# ---- finalize schemas
SCHEMAS["ErrorCode"] = {"type": "string", "enum": list(ERRORS.keys())}
def clean(x):
    if isinstance(x, dict):
        if "required" in x and x["required"] == []: del x["required"]
        for v in x.values(): clean(v)
    elif isinstance(x, list):
        for v in x: clean(v)
clean(SCHEMAS)
# tidy Room.inUse description artefact
SCHEMAS["Room"]["properties"]["inUse"] = {"type": "boolean", "description": "Referenced by a published plan or an active configuration"}

MODULE = {"Auth": "auth", "System": "platform", "Users": "users", "Settings": "users", "Sessions": "exam-sessions", "Candidates": "candidates-import",
          "Rooms": "rooms-seats", "Allocation": "allocation", "Roster": "roster", "Publish": "publishing", "Exports": "exports", "Audit": "audit"}
TAGDESC = {"Auth": "Login, logout, password, current user", "System": "Health", "Users": "User and invigilator directory (S-14)", "Settings": "Institution settings and policy defaults (S-16)",
           "Sessions": "Sessions, subjects, dashboard (S-02, S-03)", "Candidates": "Import and candidate list (S-04, S-05)", "Rooms": "Rooms and seat maps (S-06, S-07)",
           "Allocation": "Configuration and allocation runs (S-08, S-09)", "Roster": "Availability and roster (S-10, S-11)", "Publish": "Publish, versions, drafts, duties (S-12)",
           "Exports": "PDF and CSV exports (S-13)", "Audit": "Audit log (S-15)"}

def ref_name(s): return s["$ref"].split("/")[-1]
def resolve(s):
    return SCHEMAS[ref_name(s)] if "$ref" in s else s

# ---- examples
UU = "3f2b8c1e-5d4a-4e7b-9a10-2c6d8e0f1a23"
NAMEHINT = {"email": "coordinator@example.edu", "fullName": "Asha Verma", "candidateName": "Asha Verma", "userName": "Asha Verma", "invigilatorName": "Ravi Kulkarni",
    "candidateId": "CAN-0001", "candidateIdA": "CAN-0001", "candidateIdB": "CAN-0002", "code": "MATH101", "subjectCode": "MATH101", "name": "Mathematics Paper 1", "sessionName": "Mathematics Paper 1",
    "building": "Main Block", "roomName": "Hall A", "group": "Batch-2026", "fileName": "candidates.csv", "institutionName": "Example Institute", "timeZone": "Asia/Kolkata",
    "engineVersion": "1.0.0", "validatorVersion": "1.0.0", "message": "Human-readable message", "csrfToken": "b1d6c9e2a7f04d3c8e5a1b2c3d4e5f60", "temporaryPassword": "Qk7-mV2p-Lw9x-Rt4n",
    "password": "correct horse battery staple", "currentPassword": "old password value", "newPassword": "new password at least 12 chars", "notes": "Final plan after room change",
    "action": "candidate.update", "entityType": "candidate", "entityId": "CAN-0001", "version": "1.0.0"}
HEX = {"snapshotHash", "outputHash", "planHash", "allocationOutputHash", "rosterOutputHash"}
INTHINT = {"rows": 10, "columns": 12, "row": 3, "column": 4, "capacity": 120, "usableSeats": 112, "candidateCount": 120, "durationMinutes": 180, "total": 1, "page": 1, "pageSize": 50,
           "totalRows": 500, "validRows": 498, "invalidRows": 2, "versionNumber": 1, "radius": 1, "idleTimeoutSeconds": 1800, "expectedValidRows": 498, "seatsPerInvigilator": 40}
def sample(s, name=None, depth=0):
    s = resolve(s)
    if "allOf" in s: return sample(s["allOf"][0], name, depth)
    t = s.get("type")
    if "enum" in s: return s["enum"][0]
    if t == "object":
        if "properties" not in s: return {}
        return {k: sample(v, k, depth + 1) for k, v in s["properties"].items()}
    if t == "array":
        return [] if depth > 5 else [sample(s["items"], name, depth + 1)]
    if t == "boolean": return False
    if t == "integer":
        v = INTHINT.get(name, s.get("minimum", 1))
        if "maximum" in s: v = min(v, s["maximum"])
        return max(v, s.get("minimum", v))
    if t == "string":
        f = s.get("format")
        if f == "uuid": return UU
        if f == "date-time": return "2026-03-14T09:00:00Z"
        if f == "date": return "2026-03-14"
        if f == "email": return NAMEHINT["email"]
        if name in HEX: return hashlib.sha256(name.encode()).hexdigest()
        return NAMEHINT.get(name, "string")
    return None

OVERRIDE = {
 "login": {"user": {"id": UU, "email": "coordinator@example.edu", "fullName": "Asha Verma", "role": "EXAM_COORDINATOR", "mustChangePassword": False, "permissions": ["listSessions", "startAllocationRun"]}, "csrfToken": "b1d6c9e2a7f04d3c8e5a1b2c3d4e5f60", "idleTimeoutSeconds": 1800},
}
def err_example(code, status):
    details = []
    msg = ERRORS[code][1]
    if code == "VALIDATION_FAILED": details = [{"field": "endsAt", "message": "must be later than startsAt"}]
    if code == "PUBLISH_BLOCKED": details = [{"code": "VALIDATOR_FAIL", "message": "Validator reported 2 violations", "count": 2}, {"code": "UNSEATED_CANDIDATES", "message": "12 candidates have no seat", "count": 12}]
    if code == "ROSTER_CONFLICT": details = [{"code": "OVERLAPPING_DUTY", "message": "Invigilator already has a duty from 09:00 to 12:00 in another session", "entityIds": [UU]}]
    if code == "IMPORT_MALFORMED": details = [{"code": "MISSING_HEADER", "message": "Required header subject_code not found"}]
    if code == "CONFIG_NO_ELIGIBLE_ROOM": details = [{"code": "CONFIG_NO_ELIGIBLE_ROOM", "message": "Subject MATH101 has no eligible room", "entityIds": [UU]}]
    return {"error": {"code": code, "message": msg, "details": details, "requestId": "7c9e6679-7425-40de-944b-e07fc1f90ae7"}}

QP = {"page": I(minimum=1, default=1), "pageSize": I(minimum=1, maximum=100, default=50), "sort": S(pattern="^[a-zA-Z]+:(asc|desc)$", description="field:asc|desc"),
      "q": S(maxLength=100), "role": R("Role"), "subjectId": UUID, "group": STR, "accessibilityNeeds": BOOL, "allocationStatus": R("CandidateAllocationStatus"), "building": STR,
      "actorId": UUID, "action": STR, "entityType": STR, "entityId": STR, "sessionId": UUID, "outcome": R("AuditOutcome"), "userId": UUID, "rosterRunId": UUID,
      "type": R("WarningType"), "severity": R("WarningSeverity"), "roomId": UUID, "from": DT, "to": DT, "format": R("ExportFormat"), "status": STR}
QP_OVERRIDE = {("listUsers", "status"): R("UserStatus"), ("listSessions", "status"): R("SessionStatus"), ("listAllocationRuns", "status"): R("RunStatus"), ("listRosterRuns", "status"): R("RunStatus")}
PATHP = {"versionNumber": I(minimum=1), "exportType": R("ExportType")}
FORMAT_REQUIRED = {"downloadVersionExport", "downloadDraftExport"}

def op_errors(o):
    codes = {}
    def add_(c): codes.setdefault(ERRORS[c][0], []).append(c) if c not in codes.get(ERRORS[c][0], []) else None
    pub = o["roles"] == PUBLIC
    if not pub:
        add_("AUTH_REQUIRED"); add_("AUTH_SESSION_EXPIRED"); add_("FORBIDDEN")
        if o["m"] != "GET": add_("CSRF_TOKEN_INVALID")
        if o["id"] not in ("changePassword", "getCurrentUser", "logout"): add_("AUTH_PASSWORD_CHANGE_REQUIRED")
    if "{" in o["p"]: add_("NOT_FOUND")
    if o["req"] or o["q"]: add_("VALIDATION_FAILED")
    if o["ifm"]: add_("VERSION_CONFLICT"); add_("PRECONDITION_REQUIRED")
    if o["idem"]: add_("IDEMPOTENCY_KEY_REQUIRED"); add_("IDEMPOTENCY_KEY_REUSED")
    add_("RATE_LIMITED"); add_("INTERNAL_ERROR")
    for c in o["errs"]: add_(c)
    return codes

def build_paths():
    paths = {}
    for o in OPS:
        full = "/api/v1" + o["p"]
        d = {"operationId": o["id"], "tags": [o["tag"]], "summary": o["sum"]}
        if o["desc"]: d["description"] = o["desc"]
        params = []
        for pn in re.findall(r"\{(\w+)\}", o["p"]):
            params.append({"name": pn, "in": "path", "required": True, "schema": PATHP.get(pn, UUID)})
        for qn in o["q"]:
            sch = QP_OVERRIDE.get((o["id"], qn), QP[qn])
            if qn in ("page", "pageSize", "sort"): params.append({"$ref": f"#/components/parameters/{qn[0].upper()+qn[1:]}"}); continue
            params.append({"name": qn, "in": "query", "required": qn == "format" and o["id"] in FORMAT_REQUIRED, "schema": sch})
        if o["ifm"]: params.append({"$ref": "#/components/parameters/IfMatch"})
        if o["idem"]: params.append({"$ref": "#/components/parameters/IdempotencyKey"})
        if params: d["parameters"] = params
        if o["req"]:
            ct = "multipart/form-data" if o["kind"] == "multipart" else "application/json"
            ex = sample(R(o["req"]), None)
            d["requestBody"] = {"required": True, "content": {ct: {"schema": R(o["req"]), **({"example": ex} if ct == "application/json" else {})}}}
        resps = {}
        ok = str(o["ok"])
        if o["ok"] == 204: resps[ok] = {"description": "No content"}
        elif o["rkind"] == "csv":
            resps[ok] = {"description": "CSV (UTF-8)", "content": {"text/csv": {"schema": {"type": "string"}}}}
        elif o["rkind"] == "file":
            hdr = {"X-Plan-Hash": {"schema": STR, "description": "planHash of the exported version (absent on drafts)"}, "X-Export-Checksum": {"schema": STR, "description": "SHA-256 of the body"},
                   "Content-Disposition": {"schema": STR}}
            resps[ok] = {"description": "File", "headers": hdr, "content": {"application/pdf": {"schema": {"type": "string", "format": "binary"}}, "text/csv": {"schema": {"type": "string"}}}}
        else:
            sch = resolve(R(o["resp"]))
            ex = OVERRIDE.get(o["id"], sample(R(o["resp"])))
            r = {"description": "Success", "content": {"application/json": {"schema": R(o["resp"]), "example": ex}}}
            if "version" in sch.get("properties", {}) and o["m"] != "DELETE": r["headers"] = {"ETag": {"schema": STR, "description": 'Weak ETag of the form W/"<version>" for If-Match'}}
            if o["ok"] == 202: r["description"] = "Accepted; poll the run resource until status is terminal"
            resps[ok] = r
        for st, cs in sorted(op_errors(o).items()):
            resps[str(st)] = {"description": "; ".join(f"{c}: {ERRORS[c][1]}" for c in cs),
                "content": {"application/json": {"schema": R("ErrorEnvelope"), "examples": {c: {"summary": c, "value": err_example(c, st)} for c in cs}}}}
        d["responses"] = resps
        d["security"] = [] if o["roles"] == PUBLIC else ([{"cookieAuth": []}] if o["m"] == "GET" else [{"cookieAuth": [], "csrfHeader": []}])
        rl = {r: "Y" for r in ROLES} if False else (o["roles"] if o["roles"] != PUBLIC else {r: "public" for r in ROLES})
        d["x-roles"] = rl
        d["x-module"] = MODULE[o["tag"]]
        d["x-audit-action"] = None
        if o["m"] != "GET" or o["id"] in ("downloadVersionExport", "downloadDraftExport", "exportAuditEntries"):
            if o["id"] in AUDIT_OVERRIDE: a = AUDIT_OVERRIDE[o["id"]]
            else:
                w = re.findall(r"[A-Z]?[a-z]+", o["id"]); a = "_".join(x.lower() for x in w[1:]) + "." + w[0].lower()
            d["x-audit-action"] = a
        else: del d["x-audit-action"]
        if o["idem"]: d["x-idempotent"] = True
        paths.setdefault(full, {})[o["m"].lower()] = d
    return paths

CHANGELOG = ["1.0.0 - 2026-12-21 - Initial contract by Role 02 (Solution Architect). Based on PM docs v1.0 (R-001..R-045). Contract changes require a version bump and an entry here."]
doc = {
 "openapi": "3.0.3",
 "info": {"title": "SeatForge API", "version": "1.0.0", "description": "Examination management and seating-allocation platform for Rack It Up 2026. Single source of truth for the HTTP contract. Conventions: docs/architecture/ARCHITECTURE.md section 5.",
          "x-changelog": CHANGELOG},
 "servers": [{"url": "/", "description": "Same origin; all paths are under /api/v1"}],
 "tags": [{"name": k, "description": v} for k, v in TAGDESC.items()],
 "paths": build_paths(),
 "components": {
   "securitySchemes": {
     "cookieAuth": {"type": "apiKey", "in": "cookie", "name": "sf_session", "description": "Opaque server-side session id; HttpOnly, Secure, SameSite=Lax"},
     "csrfHeader": {"type": "apiKey", "in": "header", "name": "X-CSRF-Token", "description": "Required on every non-GET call; value from login or getCurrentUser"}},
   "parameters": {
     "IfMatch": {"name": "If-Match", "in": "header", "required": True, "schema": STR, "description": 'ETag W/"<version>" from the last read; mismatch gives 409 VERSION_CONFLICT, absence gives 428 PRECONDITION_REQUIRED'},
     "IdempotencyKey": {"name": "Idempotency-Key", "in": "header", "required": True, "schema": UUID, "description": "Client-generated UUID; replays within 24 h return the stored response"},
     "Page": {"name": "page", "in": "query", "schema": QP["page"]},
     "PageSize": {"name": "pageSize", "in": "query", "schema": QP["pageSize"]},
     "Sort": {"name": "sort", "in": "query", "schema": QP["sort"]}},
   "schemas": SCHEMAS},
}
hdr = "# SeatForge API contract - openapi.yaml\n# CHANGELOG (newest first)\n" + "".join(f"#   {c}\n" for c in CHANGELOG) + "# Source of truth for the API. packages/shared-types is generated from this contract (docs/architecture/tools).\n"
with open(f"{ARCH}/openapi.yaml", "w", encoding="utf-8") as f:
    f.write(hdr); yaml.safe_dump(doc, f, sort_keys=False, allow_unicode=True, width=120)

# ---- tools copy
import shutil
for fn in ("spec.py", "build.py"): shutil.copy(f"/home/claude/arch/{fn}", f"{ARCH}/tools/{fn}")

# ---- TypeScript
def ts(s, ind=0):
    pad = "  " * ind
    if "$ref" in s: return ref_name(s)
    if "allOf" in s:
        t = ts(s["allOf"][0], ind); return t + (" | null" if s.get("nullable") else "")
    if "enum" in s: return " | ".join(json.dumps(v) for v in s["enum"])
    t = s.get("type"); n = " | null" if s.get("nullable") else ""
    if t == "string": return ("unknown" if s.get("format") == "binary" else "string") + n
    if t in ("integer", "number"): return "number" + n
    if t == "boolean": return "boolean" + n
    if t == "array":
        inner = ts(s["items"], ind); inner = f"({inner})" if "|" in inner else inner
        return inner + "[]" + n
    if t == "object":
        if "properties" not in s: return "Record<string, unknown>" + n
        req = set(s.get("required", []))
        lines = ["{"]
        for k, v in s["properties"].items():
            if v.get("description"): lines.append(f"{pad}  /** {v['description']} */")
            lines.append(f"{pad}  {k}{'' if k in req else '?'}: {ts(v, ind + 1)};")
        lines.append(pad + "}")
        return "\n".join(lines) + n
    return "unknown"

enums = {k: v for k, v in SCHEMAS.items() if "enum" in v}
objs = {k: v for k, v in SCHEMAS.items() if "enum" not in v}
HEADER = "// GENERATED from docs/architecture/openapi.yaml v1.0.0 by docs/architecture/tools/build.py. Do not edit by hand; send a change request to Role 02.\n"
e = [HEADER]
for k, v in enums.items():
    e.append(f"export const {k} = {{\n" + "".join(f"  {re.sub('[^A-Za-z0-9_]', '_', x)}: {json.dumps(x)},\n" for x in v["enum"]) + f"}} as const;\nexport type {k} = (typeof {k})[keyof typeof {k}];\n")
open(f"{ST}/src/enums.ts", "w").write("\n".join(e))
d = [HEADER, "import type {\n" + "".join(f"  {k},\n" for k in enums) + "} from \"./enums\";\n"]
for k, v in objs.items():
    d.append(f"export interface {k} {ts(v)}\n")
open(f"{ST}/src/dto.ts", "w").write("\n".join(d))

ops_ts = [HEADER, 'import type { Role } from "./enums";\n',
          "export type AccessLevel = \"Y\" | \"own\" | \"pub\" | \"public\";\n",
          "export const OPERATIONS = {"]
for o in OPS:
    rl = o["roles"] if o["roles"] != PUBLIC else {r: "public" for r in ROLES}
    ops_ts.append(f"  {o['id']}: {{ method: \"{o['m']}\", path: \"/api/v1{o['p']}\", module: \"{MODULE[o['tag']]}\", idempotent: {str(o['idem']).lower()}, ifMatch: {str(o['ifm']).lower()}, roles: {json.dumps(rl)} }},")
ops_ts.append("} as const;\n")
ops_ts.append("export type OperationId = keyof typeof OPERATIONS;\nexport const OPERATION_IDS = Object.keys(OPERATIONS) as OperationId[];\n")
ops_ts.append("""/** Level of access a role has to an operation; undefined when denied. Scope rules for \"own\" and \"pub\" are in docs/architecture/RBAC_MATRIX.md. */
export function accessLevel(role: Role, operationId: OperationId): Exclude<AccessLevel, "-"> | undefined {
  const level = (OPERATIONS[operationId].roles as Record<string, string>)[role];
  return level === "-" || level === undefined ? undefined : (level as Exclude<AccessLevel, "-">);
}
export function isAllowed(role: Role, operationId: OperationId): boolean {
  return accessLevel(role, operationId) !== undefined;
}
export function permissionsFor(role: Role): OperationId[] {
  return OPERATION_IDS.filter((id) => isAllowed(role, id));
}
""")
open(f"{ST}/src/operations.ts", "w").write("\n".join(ops_ts))
er = [HEADER, 'import type { ErrorCode } from "./enums";\n', "export const ERROR_HTTP_STATUS: Record<ErrorCode, number> = {"]
er += [f"  {c}: {s}," for c, (s, m) in ERRORS.items()]
er.append("};\n")
er.append("export const ERROR_MEANING: Record<ErrorCode, string> = {")
er += [f"  {c}: {json.dumps(m)}," for c, (s, m) in ERRORS.items()]
er.append("};\n")
open(f"{ST}/src/errors.ts", "w").write("\n".join(er))
open(f"{ST}/src/constants.ts", "w").write(HEADER + """
export const API_BASE_PATH = "/api/v1";
export const HEADERS = {
  IF_MATCH: "If-Match",
  ETAG: "ETag",
  IDEMPOTENCY_KEY: "Idempotency-Key",
  CSRF: "X-CSRF-Token",
  REQUEST_ID: "X-Request-Id",
  PLAN_HASH: "X-Plan-Hash",
  EXPORT_CHECKSUM: "X-Export-Checksum",
} as const;
export const SESSION_COOKIE = "sf_session";
export const LIMITS = {
  IMPORT_MAX_BYTES: 10 * 1024 * 1024,
  IMPORT_MAX_ROWS: 20000,
  IMPORT_PREVIEW_ROWS: 50,
  PAGE_SIZE_DEFAULT: 50,
  PAGE_SIZE_MAX: 100,
  SEAT_GRID_MAX: 50,
  SUBJECT_DURATION_MAX_MINUTES: 480,
  LOGIN_MAX_FAILURES: 5,
  LOGIN_LOCK_MINUTES: 15,
  SESSION_IDLE_MINUTES: 30,
  IDEMPOTENCY_TTL_HOURS: 24,
} as const;
""")
open(f"{ST}/src/index.ts", "w").write(HEADER + 'export * from "./enums";\nexport * from "./dto";\nexport * from "./errors";\nexport * from "./operations";\nexport * from "./constants";\n')
json.dump({"name": "@seatforge/shared-types", "version": "1.0.0", "description": "SeatForge API DTOs, enums, error codes and RBAC table generated from docs/architecture/openapi.yaml",
           "main": "dist/index.js", "types": "dist/index.d.ts", "files": ["dist", "src"], "license": "UNLICENSED", "private": True,
           "scripts": {"build": "tsc -p tsconfig.json", "typecheck": "tsc -p tsconfig.json --noEmit"}, "devDependencies": {"typescript": "5.6.3"}}, open(f"{ST}/package.json", "w"), indent=2)
json.dump({"compilerOptions": {"target": "ES2020", "module": "commonjs", "declaration": True, "strict": True, "noUncheckedIndexedAccess": True, "outDir": "dist", "rootDir": "src", "skipLibCheck": True, "esModuleInterop": True}, "include": ["src"]}, open(f"{ST}/tsconfig.json", "w"), indent=2)
open(f"{ST}/README.md", "w").write("""# @seatforge/shared-types
DTOs, enums, error codes, operation table and RBAC helpers for the SeatForge API. Owned by Role 02 (Solution Architect).

- `src/enums.ts`, `src/dto.ts`: generated from `docs/architecture/openapi.yaml` schemas.
- `src/errors.ts`: every ErrorCode with its HTTP status.
- `src/operations.ts`: every operationId with method, path, module and role access (`isAllowed`, `permissionsFor`).
- `src/constants.ts`: header names and limits shared by API and web.

Consumers (Roles 05 and 07) import from `@seatforge/shared-types`; they must not edit these files. To change the contract send a change request to Role 02, who bumps the version and regenerates with `python3 docs/architecture/tools/build.py`.

Build: `npm install && npm run build`.
""")

# ---- RBAC matrix
sym = {"Y": "Y", "own": "own", "pub": "pub", "-": "-", "public": "public"}
rows = []
for o in OPS:
    rl = o["roles"] if o["roles"] != PUBLIC else {r: "public" for r in ROLES}
    rows.append(f"| {o['id']} | {o['m']} /api/v1{o['p']} | " + " | ".join(sym[rl[r]] for r in ROLES) + " |")
cnt = {r: sum(1 for o in OPS if o["roles"] != PUBLIC and o["roles"][r] != "-") for r in ROLES}
n_pub = sum(1 for o in OPS if o["roles"] == PUBLIC)
w = open(f"{ARCH}/RBAC_MATRIX.md", "w")
w.write(f"""# SeatForge - RBAC Matrix
Version 1.0 | Generated from `openapi.yaml` (`x-roles`) so the matrix and contract cannot drift. Covers {len(OPS)} operations x 4 roles. Source requirements: R-002, R-036.

## Legend
| Symbol | Meaning |
|---|---|
| Y | Allowed |
| - | Denied: 403 FORBIDDEN (or 404 NOT_FOUND where existence must not leak) |
| own | Allowed only for the caller's own records (see scope rules) |
| pub | Allowed only for published data: sessions that have an ACTIVE version, and published versions (never drafts, runs or imports) |
| public | No authentication required |

## Scope rules
1. **own (Invigilator):** availability windows where `userId` equals the caller; `getVersionRoomPlan` only for rooms where the caller has a duty in the ACTIVE version, returning candidateId, fullName, subjectCode and seat for that room only; `downloadVersionExport` only for `INVIGILATOR_ROSTER`, filtered to the caller's duties; `listMyDuties` returns only the caller's duties. Violations return 403 (known resource, wrong owner) or 404 (resource hidden).
2. **pub (Viewer/Auditor):** sees `listSessions`, `getSession`, subjects, versions, assignments, rosters, room plans and exports only for sessions with an ACTIVE version and only for published versions. Drafts, runs, imports and configuration return 404.
3. **Administrator reads, Coordinator writes:** Administrators can read candidates, configs, runs and rosters but cannot import, configure, run, roster, publish or export drafts (separation of duties, PM D-008 / OPQ-18).
4. **Authorization order:** authenticate -> must-change-password gate -> CSRF (non-GET) -> role check -> scope check -> validation -> business rules. Role checks happen before any body parsing that could reveal data.
5. **Deactivation:** a deactivated user's server-side sessions are deleted in the same transaction, so access ends on the next request (requirement: <= 60 s).
6. **must-change-password:** until `changePassword` succeeds only `changePassword`, `getCurrentUser` and `logout` are allowed (AUTH_PASSWORD_CHANGE_REQUIRED).
7. **Audit:** every state-changing operation, every export download, and every denied privileged call is written to the audit log (see `x-audit-action` in openapi.yaml).

## Matrix
| operationId | Endpoint | ADMINISTRATOR | EXAM_COORDINATOR | INVIGILATOR | VIEWER_AUDITOR |
|---|---|---|---|---|---|
""")
w.write("\n".join(rows) + "\n")
w.write(f"""
## Summary
| Role | Operations allowed (any level) | Of {len(OPS)} ({n_pub} public) |
|---|---|---|
""" + "\n".join(f"| {r} | {cnt[r]} | |" for r in ROLES) + """

## Conformance with PRD section 6 (permission matrix)
| PRD capability | Operations | Result |
|---|---|---|
| Manage users, roles, settings | listUsers, createUser, getUser, updateUser, deactivateUser, reactivateUser, updateInstitutionSettings | Administrator only, as PRD |
| Create / archive sessions | createSession, updateSession, archiveSession | Administrator, Coordinator, as PRD |
| Create / delete rooms | createRoom, updateRoom, deleteRoom | Administrator only, as PRD |
| Edit seat maps, subjects | putSeatMap, createSubject, updateSubject, deleteSubject | Administrator, Coordinator, as PRD |
| Import / edit candidates | createCandidateImport .. cancelCandidateImport, createCandidate, updateCandidate, deleteCandidate | Coordinator only, as PRD |
| Configure and run allocation | putAllocationConfig, validateAllocationConfig, startAllocationRun, cancelAllocationRun | Coordinator only, as PRD |
| Enter availability | createAvailabilityWindow, updateAvailabilityWindow, deleteAvailabilityWindow | Coordinator all, Invigilator own, as PRD |
| Generate roster | startRosterRun, cancelRosterRun, addRosterDuty, removeRosterDuty | Coordinator only, as PRD |
| Publish | publishPlan, startDraftVersion, discardDraftVersion | Coordinator only, as PRD |
| View drafts | getAllocationRun, listAllocationRunAssignments, getRosterRun, getDraftVersion | Administrator, Coordinator, as PRD |
| View published | listPlanVersions, getPlanVersion, listVersionAssignments, getVersionRoster, getVersionRoomPlan, listMyDuties | all roles within scope, as PRD |
| Export drafts / published | downloadDraftExport / downloadVersionExport | Coordinator / all within scope, as PRD |
| View audit log | listAuditEntries, exportAuditEntries | Administrator, Viewer/Auditor, as PRD |

### Deviations and clarifications (sent to Role 01 for confirmation)
| ID | Deviation | Reason |
|---|---|---|
| DEV-01 | Coordinator may read institution settings (`getInstitutionSettings`) | Needed to show policy defaults on S-08 |
| DEV-02 | Administrator may read candidates (`listCandidates`, `getCandidate`) | PRD lets Administrator view drafts; read-only |
| DEV-03 | Administrator and Coordinator may list invigilators (`listInvigilators`) | Needed for S-10 and S-11 |
| DEV-04 | Administrator may read availability: no. `listAvailabilityWindows` is Coordinator and own-Invigilator only | PRD: Administrator "-" |
""")
w.close()
print("built", len(OPS), "operations;", len(ERRORS), "error codes;", len(SCHEMAS), "schemas")
