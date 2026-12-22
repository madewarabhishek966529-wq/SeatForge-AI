PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS institutions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'COORDINATOR', 'INVIGILATOR', 'VIEWER')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS exam_sessions (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ALLOCATED', 'PUBLISHED', 'ARCHIVED')),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (institution_id, code)
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  UNIQUE (institution_id, code)
);

CREATE TABLE IF NOT EXISTS candidate_groups (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE (institution_id, code)
);

CREATE TABLE IF NOT EXISTS candidates (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  candidate_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  requires_accessible_seat INTEGER NOT NULL DEFAULT 0,
  group_id TEXT REFERENCES candidate_groups(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (institution_id, candidate_code)
);

CREATE TABLE IF NOT EXISTS candidate_registrations (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  UNIQUE (session_id, candidate_id)
);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  rows_count INTEGER NOT NULL CHECK (rows_count > 0),
  cols_count INTEGER NOT NULL CHECK (cols_count > 0),
  is_accessible INTEGER NOT NULL DEFAULT 0,
  UNIQUE (institution_id, code)
);

CREATE TABLE IF NOT EXISTS seats (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  seat_code TEXT NOT NULL,
  row_index INTEGER NOT NULL CHECK (row_index >= 0),
  col_index INTEGER NOT NULL CHECK (col_index >= 0),
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'BLOCKED', 'RESERVED', 'ACCESSIBLE')),
  UNIQUE (room_id, seat_code),
  UNIQUE (room_id, row_index, col_index)
);

CREATE TABLE IF NOT EXISTS allocation_runs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  engine_version TEXT NOT NULL,
  input_snapshot_hash TEXT NOT NULL,
  input_snapshot_json TEXT NOT NULL,
  config_json TEXT NOT NULL,
  is_feasible INTEGER NOT NULL,
  soft_score REAL NOT NULL DEFAULT 0,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS allocation_assignments (
  id TEXT PRIMARY KEY,
  allocation_run_id TEXT NOT NULL REFERENCES allocation_runs(id) ON DELETE CASCADE,
  registration_id TEXT NOT NULL REFERENCES candidate_registrations(id) ON DELETE RESTRICT,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  seat_id TEXT NOT NULL REFERENCES seats(id) ON DELETE RESTRICT,
  UNIQUE (allocation_run_id, registration_id),
  UNIQUE (allocation_run_id, seat_id)
);

CREATE TABLE IF NOT EXISTS invigilators (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  max_duties_per_day INTEGER NOT NULL DEFAULT 2 CHECK (max_duties_per_day > 0)
);

CREATE TABLE IF NOT EXISTS duties (
  id TEXT PRIMARY KEY,
  invigilator_id TEXT NOT NULL REFERENCES invigilators(id) ON DELETE RESTRICT,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  start_iso TEXT NOT NULL,
  end_iso TEXT NOT NULL,
  CHECK (end_iso > start_iso)
);

CREATE TABLE IF NOT EXISTS published_versions (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE RESTRICT,
  allocation_run_id TEXT NOT NULL REFERENCES allocation_runs(id) ON DELETE RESTRICT,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  snapshot_hash TEXT NOT NULL,
  snapshot_json TEXT NOT NULL,
  published_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  published_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (session_id, version_number)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Immutability triggers for SQLite
CREATE TRIGGER IF NOT EXISTS trg_published_versions_no_update
BEFORE UPDATE ON published_versions
BEGIN
  SELECT RAISE(ABORT, 'Table published_versions is immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_published_versions_no_delete
BEFORE DELETE ON published_versions
BEGIN
  SELECT RAISE(ABORT, 'Table published_versions is immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_events_no_update
BEFORE UPDATE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'Table audit_events is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_events_no_delete
BEFORE DELETE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'Table audit_events is append-only');
END;
