PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS institutions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS institution_settings (
  institution_id TEXT PRIMARY KEY REFERENCES institutions(id) ON DELETE CASCADE,
  institution_name TEXT NOT NULL,
  time_zone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  policy_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMINISTRATOR', 'EXAM_COORDINATOR', 'INVIGILATOR', 'VIEWER_AUDITOR')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DEACTIVATED')),
  must_change_password INTEGER NOT NULL DEFAULT 0,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  failed_window_start TEXT,
  locked_until TEXT,
  last_login_at TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);

CREATE TABLE IF NOT EXISTS exam_sessions (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  exam_date TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ALLOCATED', 'PUBLISHED', 'ARCHIVED')),
  active_version_number INTEGER,
  draft_version_number INTEGER,
  allocation_input_revision INTEGER NOT NULL DEFAULT 1,
  roster_input_revision INTEGER NOT NULL DEFAULT 1,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (institution_id, name, exam_date),
  CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0 AND duration_minutes <= 480),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  UNIQUE (session_id, code)
);

CREATE TABLE IF NOT EXISTS candidate_imports (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('CSV', 'XLSX')),
  status TEXT NOT NULL CHECK (status IN ('PREVIEW_READY', 'COMMITTING', 'COMMITTED', 'CANCELLED', 'EXPIRED', 'FAILED')),
  total_rows INTEGER NOT NULL,
  valid_rows INTEGER NOT NULL,
  invalid_rows INTEGER NOT NULL,
  preview_json TEXT NOT NULL,
  valid_payload_json TEXT NOT NULL,
  errors_json TEXT NOT NULL,
  error_summary_json TEXT NOT NULL,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS candidates (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  group_code TEXT,
  accessibility_needs INTEGER NOT NULL DEFAULT 0,
  email TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (session_id, candidate_id)
);
CREATE INDEX IF NOT EXISTS idx_candidates_session_subject ON candidates(session_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_candidates_session_group ON candidates(session_id, group_code);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  building TEXT NOT NULL,
  rows_count INTEGER NOT NULL CHECK (rows_count > 0 AND rows_count <= 50),
  cols_count INTEGER NOT NULL CHECK (cols_count > 0 AND cols_count <= 50),
  version INTEGER NOT NULL DEFAULT 1,
  seat_map_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (institution_id, building, name)
);

CREATE TABLE IF NOT EXISTS seat_overrides (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  row_index INTEGER NOT NULL CHECK (row_index >= 0),
  col_index INTEGER NOT NULL CHECK (col_index >= 0),
  state TEXT NOT NULL CHECK (state IN ('BLOCKED', 'RESERVED', 'ACCESSIBLE')),
  reserved_reason TEXT,
  PRIMARY KEY (room_id, row_index, col_index)
);

CREATE TABLE IF NOT EXISTS allocation_configs (
  session_id TEXT PRIMARY KEY REFERENCES exam_sessions(id) ON DELETE CASCADE,
  subject_rooms_json TEXT NOT NULL,
  rules_json TEXT NOT NULL,
  weights_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS allocation_runs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'INFEASIBLE', 'FAILED', 'CANCELLED')),
  config_version INTEGER NOT NULL,
  input_revision INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  snapshot_hash TEXT,
  engine_version TEXT,
  output_hash TEXT,
  validation_json TEXT,
  scores_json TEXT,
  assigned_count INTEGER NOT NULL DEFAULT 0,
  unassigned_count INTEGER NOT NULL DEFAULT 0,
  warning_count INTEGER NOT NULL DEFAULT 0,
  infeasibility_json TEXT,
  failure_json TEXT,
  requested_by TEXT NOT NULL,
  queued_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT,
  duration_ms INTEGER
);
CREATE INDEX IF NOT EXISTS idx_alloc_runs_session ON allocation_runs(session_id, queued_at DESC);

CREATE TABLE IF NOT EXISTS allocation_assignments (
  run_id TEXT NOT NULL REFERENCES allocation_runs(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL,
  candidate_name TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  room_name TEXT NOT NULL,
  row_index INTEGER NOT NULL,
  col_index INTEGER NOT NULL,
  accessible_seat INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (run_id, candidate_id),
  UNIQUE (run_id, room_id, row_index, col_index)
);

CREATE TABLE IF NOT EXISTS allocation_warnings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL REFERENCES allocation_runs(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('INFO', 'WARN', 'HIGH')),
  message TEXT NOT NULL,
  candidate_ids_json TEXT NOT NULL,
  room_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_alloc_warnings_run ON allocation_warnings(run_id);

CREATE TABLE IF NOT EXISTS availability_windows (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_availability_user ON availability_windows(user_id, starts_at);

CREATE TABLE IF NOT EXISTS roster_runs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  allocation_run_id TEXT NOT NULL REFERENCES allocation_runs(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'INFEASIBLE', 'FAILED', 'CANCELLED')),
  input_revision INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  snapshot_hash TEXT,
  engine_version TEXT,
  output_hash TEXT,
  manually_adjusted INTEGER NOT NULL DEFAULT 0,
  validation_json TEXT,
  shortfalls_json TEXT NOT NULL,
  stats_json TEXT,
  failure_json TEXT,
  requested_by TEXT NOT NULL,
  queued_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_roster_runs_session ON roster_runs(session_id, queued_at DESC);

CREATE TABLE IF NOT EXISTS roster_duties (
  id TEXT PRIMARY KEY,
  roster_run_id TEXT NOT NULL REFERENCES roster_runs(id) ON DELETE CASCADE,
  invigilator_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  invigilator_name TEXT NOT NULL,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  room_name TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  manual INTEGER NOT NULL DEFAULT 0,
  UNIQUE (roster_run_id, invigilator_id, room_id)
);

CREATE TABLE IF NOT EXISTS plan_versions (
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE RESTRICT,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'SUPERSEDED')),
  plan_hash TEXT NOT NULL,
  snapshot_hash TEXT NOT NULL,
  allocation_output_hash TEXT NOT NULL,
  roster_output_hash TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  validator_result TEXT NOT NULL CHECK (validator_result IN ('PASS', 'FAIL')),
  published_by_id TEXT NOT NULL,
  published_by_name TEXT NOT NULL,
  published_at TEXT NOT NULL,
  notes TEXT,
  candidate_count INTEGER NOT NULL,
  room_count INTEGER NOT NULL,
  warning_count INTEGER NOT NULL,
  scores_json TEXT NOT NULL,
  PRIMARY KEY (session_id, version_number)
);

CREATE TABLE IF NOT EXISTS plan_version_assignments (
  session_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  candidate_id TEXT NOT NULL,
  candidate_name TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  group_code TEXT,
  room_id TEXT NOT NULL,
  room_name TEXT NOT NULL,
  row_index INTEGER NOT NULL,
  col_index INTEGER NOT NULL,
  accessible_seat INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (session_id, version_number, candidate_id),
  UNIQUE (session_id, version_number, room_id, row_index, col_index),
  FOREIGN KEY (session_id, version_number) REFERENCES plan_versions(session_id, version_number)
);

CREATE TABLE IF NOT EXISTS plan_version_duties (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  invigilator_id TEXT NOT NULL,
  invigilator_name TEXT NOT NULL,
  room_id TEXT NOT NULL,
  room_name TEXT NOT NULL,
  building TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  manual INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (session_id, version_number) REFERENCES plan_versions(session_id, version_number)
);
CREATE INDEX IF NOT EXISTS idx_pvd_invig ON plan_version_duties(invigilator_id, starts_at);

CREATE TABLE IF NOT EXISTS plan_version_rooms (
  session_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  room_id TEXT NOT NULL,
  room_name TEXT NOT NULL,
  building TEXT NOT NULL,
  rows_count INTEGER NOT NULL,
  cols_count INTEGER NOT NULL,
  seats_json TEXT NOT NULL,
  PRIMARY KEY (session_id, version_number, room_id),
  FOREIGN KEY (session_id, version_number) REFERENCES plan_versions(session_id, version_number)
);

CREATE TABLE IF NOT EXISTS session_drafts (
  session_id TEXT PRIMARY KEY REFERENCES exam_sessions(id) ON DELETE CASCADE,
  draft_number INTEGER NOT NULL,
  based_on_version_number INTEGER NOT NULL,
  created_by_id TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS export_artifacts (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  version_number INTEGER,
  run_id TEXT,
  export_type TEXT NOT NULL,
  format TEXT NOT NULL,
  checksum TEXT NOT NULL,
  plan_hash TEXT,
  generated_by TEXT,
  generated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  idempotency_key TEXT NOT NULL,
  user_id TEXT NOT NULL,
  route TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  response_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  PRIMARY KEY (idempotency_key, user_id, route)
);

CREATE TABLE IF NOT EXISTS audit_entries (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  occurred_at TEXT NOT NULL,
  actor_id TEXT,
  actor_name TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  session_id TEXT,
  request_id TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('SUCCESS', 'DENIED', 'FAILED')),
  before_json TEXT,
  after_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_occurred ON audit_entries(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_entries(action);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_entries(actor_id);

-- Immutability triggers: plan_versions may ONLY transition status ACTIVE -> SUPERSEDED.
CREATE TRIGGER IF NOT EXISTS trg_plan_versions_immutable_update
BEFORE UPDATE ON plan_versions
WHEN NOT (
  OLD.status = 'ACTIVE'
  AND NEW.status = 'SUPERSEDED'
  AND OLD.session_id = NEW.session_id
  AND OLD.version_number = NEW.version_number
  AND OLD.plan_hash = NEW.plan_hash
  AND OLD.snapshot_hash = NEW.snapshot_hash
  AND OLD.allocation_output_hash = NEW.allocation_output_hash
  AND OLD.roster_output_hash = NEW.roster_output_hash
  AND OLD.engine_version = NEW.engine_version
  AND OLD.validator_result = NEW.validator_result
  AND OLD.published_by_id = NEW.published_by_id
  AND OLD.published_by_name = NEW.published_by_name
  AND OLD.published_at = NEW.published_at
  AND COALESCE(OLD.notes, '') = COALESCE(NEW.notes, '')
  AND OLD.candidate_count = NEW.candidate_count
  AND OLD.room_count = NEW.room_count
  AND OLD.warning_count = NEW.warning_count
  AND OLD.scores_json = NEW.scores_json
)
BEGIN
  SELECT RAISE(ABORT, 'Published plan_versions rows are immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_plan_versions_no_delete
BEFORE DELETE ON plan_versions
BEGIN
  SELECT RAISE(ABORT, 'Published plan_versions rows cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS trg_pva_no_update
BEFORE UPDATE ON plan_version_assignments
BEGIN
  SELECT RAISE(ABORT, 'Published version assignments are immutable');
END;
CREATE TRIGGER IF NOT EXISTS trg_pva_no_delete
BEFORE DELETE ON plan_version_assignments
BEGIN
  SELECT RAISE(ABORT, 'Published version assignments cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS trg_pvd_no_update
BEFORE UPDATE ON plan_version_duties
BEGIN
  SELECT RAISE(ABORT, 'Published version duties are immutable');
END;
CREATE TRIGGER IF NOT EXISTS trg_pvd_no_delete
BEFORE DELETE ON plan_version_duties
BEGIN
  SELECT RAISE(ABORT, 'Published version duties cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS trg_pvr_no_update
BEFORE UPDATE ON plan_version_rooms
BEGIN
  SELECT RAISE(ABORT, 'Published version rooms are immutable');
END;
CREATE TRIGGER IF NOT EXISTS trg_pvr_no_delete
BEFORE DELETE ON plan_version_rooms
BEGIN
  SELECT RAISE(ABORT, 'Published version rooms cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_no_update
BEFORE UPDATE ON audit_entries
BEGIN
  SELECT RAISE(ABORT, 'Table audit_entries is append-only');
END;
CREATE TRIGGER IF NOT EXISTS trg_audit_no_delete
BEFORE DELETE ON audit_entries
BEGIN
  SELECT RAISE(ABORT, 'Table audit_entries is append-only');
END;
