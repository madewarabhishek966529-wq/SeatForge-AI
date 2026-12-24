import { randomUUID } from 'node:crypto';
import type { PolicyDefaults } from '@seatforge/shared-types';
import type { Db } from './database';
import { hashPassword } from '../platform/security';

export const DEFAULT_INSTITUTION_ID = 'inst-rack-it-up-2026';

export const DEFAULT_POLICY: PolicyDefaults = {
  separationRadius: 1,
  sameGroupSeverity: 'HARD',
  sameSubjectSeverity: 'SOFT',
  seatsPerInvigilator: 30,
  maxDutiesPerDay: 2,
  minDutyGapMinutes: 30,
  occupancyBalanceTolerancePct: 15,
  softWeights: {
    spreadGroup: 70,
    spreadSubject: 45,
    balanceOccupancy: 60,
    minimiseUnusedCapacity: 25,
    accessiblePreference: 90,
    invigilatorBalance: 60,
  },
};

export function seedIfEmpty(db: Db, force = false): boolean {
  const existingUsers = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number };
  if (!force && existingUsers.c > 0) return false;

  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT OR IGNORE INTO institutions (id, name, code, created_at)
       VALUES (?, ?, ?, ?)`
    ).run(DEFAULT_INSTITUTION_ID, 'Rack It Up 2026 — National Examination Center', 'RIU2026', now);

    db.prepare(
      `INSERT OR IGNORE INTO institution_settings (institution_id, institution_name, time_zone, policy_json, version, updated_at)
       VALUES (?, ?, ?, ?, 1, ?)`
    ).run(
      DEFAULT_INSTITUTION_ID,
      'Rack It Up 2026 — National Examination Center',
      'Asia/Kolkata',
      JSON.stringify(DEFAULT_POLICY),
      now
    );

    const seedUsers = [
      { id: 'usr-admin-01', email: 'admin@seatforge.edu', name: 'Dr. Ananya Rao', role: 'ADMINISTRATOR', pass: 'AdminPass2026!' },
      { id: 'usr-coord-01', email: 'coordinator@seatforge.edu', name: 'Vikram Deshmukh', role: 'EXAM_COORDINATOR', pass: 'CoordPass2026!' },
      { id: 'usr-invig-01', email: 'invigilator@seatforge.edu', name: 'Arjun Nair', role: 'INVIGILATOR', pass: 'InvigPass2026!' },
      { id: 'usr-invig-02', email: 'priya.invig@seatforge.edu', name: 'Priya Menon', role: 'INVIGILATOR', pass: 'InvigPass2026!' },
      { id: 'usr-invig-03', email: 'rohan.invig@seatforge.edu', name: 'Rohan Kulkarni', role: 'INVIGILATOR', pass: 'InvigPass2026!' },
      { id: 'usr-invig-04', email: 'meera.invig@seatforge.edu', name: 'Meera Joshi', role: 'INVIGILATOR', pass: 'InvigPass2026!' },
      { id: 'usr-audit-01', email: 'auditor@seatforge.edu', name: 'Prof. Kabir Sen', role: 'VIEWER_AUDITOR', pass: 'AuditPass2026!' },
    ];

    const insertUser = db.prepare(
      `INSERT OR IGNORE INTO users (id, institution_id, email, password_hash, full_name, role, status, must_change_password, version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', 0, 1, ?, ?)`
    );
    for (const u of seedUsers) {
      insertUser.run(u.id, DEFAULT_INSTITUTION_ID, u.email, hashPassword(u.pass), u.name, u.role, now, now);
    }

    // Seed Rooms
    const rooms = [
      {
        id: 'room-a101',
        name: 'Hall A-101',
        building: 'Main Block',
        rows: 6,
        cols: 8,
        overrides: [
          { row: 0, col: 0, state: 'ACCESSIBLE', reason: null },
          { row: 0, col: 7, state: 'ACCESSIBLE', reason: null },
          { row: 2, col: 3, state: 'BLOCKED', reason: null },
          { row: 2, col: 4, state: 'BLOCKED', reason: null },
          { row: 5, col: 0, state: 'RESERVED', reason: 'Faculty desk' },
        ],
      },
      {
        id: 'room-b204',
        name: 'Hall B-204',
        building: 'Science Wing',
        rows: 8,
        cols: 10,
        overrides: [
          { row: 0, col: 0, state: 'ACCESSIBLE', reason: null },
          { row: 0, col: 1, state: 'ACCESSIBLE', reason: null },
          { row: 0, col: 8, state: 'ACCESSIBLE', reason: null },
          { row: 0, col: 9, state: 'ACCESSIBLE', reason: null },
          { row: 3, col: 4, state: 'BLOCKED', reason: null },
          { row: 3, col: 5, state: 'BLOCKED', reason: null },
          { row: 4, col: 4, state: 'BLOCKED', reason: null },
          { row: 4, col: 5, state: 'BLOCKED', reason: null },
          { row: 7, col: 0, state: 'RESERVED', reason: 'Backup desk' },
          { row: 7, col: 9, state: 'RESERVED', reason: 'Reserve desk' },
        ],
      },
      {
        id: 'room-c301',
        name: 'Lab C-301',
        building: 'Engineering Block',
        rows: 5,
        cols: 6,
        overrides: [
          { row: 0, col: 0, state: 'ACCESSIBLE', reason: null },
          { row: 0, col: 5, state: 'ACCESSIBLE', reason: null },
          { row: 2, col: 2, state: 'BLOCKED', reason: null },
        ],
      },
    ];

    const insertRoom = db.prepare(
      `INSERT OR IGNORE INTO rooms (id, institution_id, name, building, rows_count, cols_count, version, seat_map_version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`
    );
    const insertSeat = db.prepare(
      `INSERT OR IGNORE INTO seat_overrides (room_id, row_index, col_index, state, reserved_reason)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const r of rooms) {
      insertRoom.run(r.id, DEFAULT_INSTITUTION_ID, r.name, r.building, r.rows, r.cols, now, now);
      for (const s of r.overrides) {
        insertSeat.run(r.id, s.row, s.col, s.state, s.reason);
      }
    }

    // Seed Exam Session (upcoming date 09:00-12:00 UTC)
    const examDate = '2026-12-29';
    const startsAt = `${examDate}T09:00:00Z`;
    const endsAt = `${examDate}T12:00:00Z`;
    const sessionId = 'sess-spring-2026-a';

    db.prepare(
      `INSERT OR IGNORE INTO exam_sessions (id, institution_id, name, exam_date, starts_at, ends_at, status, allocation_input_revision, roster_input_revision, version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'DRAFT', 1, 1, 1, ?, ?)`
    ).run(sessionId, DEFAULT_INSTITUTION_ID, 'Spring Finals — Session A', examDate, startsAt, endsAt, now, now);

    const subjects = [
      { id: 'subj-cs101', code: 'CS101', name: 'Data Structures & Algorithms', duration: 180 },
      { id: 'subj-math201', code: 'MATH201', name: 'Linear Algebra & Calculus', duration: 180 },
      { id: 'subj-phy105', code: 'PHY105', name: 'Applied Electromagnetics', duration: 150 },
    ];
    const insertSubject = db.prepare(
      `INSERT OR IGNORE INTO subjects (id, session_id, code, name, duration_minutes, version, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?)`
    );
    for (const s of subjects) {
      insertSubject.run(s.id, sessionId, s.code, s.name, s.duration, now);
    }

    // Seed 42 realistic synthetic candidates across 4 groups
    const firstNames = ['Aarav', 'Diya', 'Ishaan', 'Kavya', 'Neha', 'Omkar', 'Pooja', 'Rahul', 'Sanya', 'Tanmay', 'Varun', 'Zara', 'Siddharth', 'Riya'];
    const lastNames = ['Sharma', 'Verma', 'Patel', 'Iyer', 'Gupta', 'Reddy', 'Kapoor', 'Bose', 'Jain', 'Chopra', 'Das', 'Malhotra'];
    const groups = ['G1', 'G2', 'G3', 'G4'];
    const insertCand = db.prepare(
      `INSERT OR IGNORE INTO candidates (id, session_id, candidate_id, full_name, subject_id, group_code, accessibility_needs, email, version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );
    for (let i = 0; i < 42; i++) {
      const subj = subjects[i % subjects.length]!;
      const candCode = `2026-${String(i + 1).padStart(4, '0')}`;
      const fullName = `${firstNames[i % firstNames.length]} ${lastNames[(i * 3) % lastNames.length]}`;
      const group = groups[i % groups.length]!;
      const accessible = i === 3 || i === 14 || i === 25 || i === 36 ? 1 : 0;
      insertCand.run(
        `cand-${String(i + 1).padStart(3, '0')}`,
        sessionId,
        candCode,
        fullName,
        subj.id,
        group,
        accessible,
        `student.${i + 1}@example.edu`,
        now,
        now
      );
    }

    // Default allocation config mapping all 3 subjects across rooms
    db.prepare(
      `INSERT OR IGNORE INTO allocation_configs (session_id, subject_rooms_json, rules_json, weights_json, version, updated_at)
       VALUES (?, ?, ?, ?, 1, ?)`
    ).run(
      sessionId,
      JSON.stringify([
        { subjectId: 'subj-cs101', roomIds: ['room-a101', 'room-b204', 'room-c301'] },
        { subjectId: 'subj-math201', roomIds: ['room-a101', 'room-b204'] },
        { subjectId: 'subj-phy105', roomIds: ['room-b204', 'room-c301'] },
      ]),
      JSON.stringify([
        { id: 'rule-same-group', type: 'SAME_GROUP', severity: 'HARD', radius: 1, candidateIdA: null, candidateIdB: null },
        { id: 'rule-same-subject', type: 'SAME_SUBJECT', severity: 'SOFT', radius: 1, candidateIdA: null, candidateIdB: null },
      ]),
      JSON.stringify(DEFAULT_POLICY.softWeights),
      now
    );

    // Seed invigilator availability windows covering the session day
    const availStart = `${examDate}T08:00:00Z`;
    const availEnd = `${examDate}T18:00:00Z`;
    const insertAvail = db.prepare(
      `INSERT OR IGNORE INTO availability_windows (id, institution_id, user_id, starts_at, ends_at, version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    );
    for (const u of seedUsers.filter((x) => x.role === 'INVIGILATOR')) {
      insertAvail.run(`avail-${u.id}`, DEFAULT_INSTITUTION_ID, u.id, availStart, availEnd, now, now);
    }

    // Initial audit entry
    db.prepare(
      `INSERT OR IGNORE INTO audit_entries (id, institution_id, occurred_at, actor_id, actor_name, actor_role, action, entity_type, entity_id, session_id, request_id, outcome, before_json, after_json)
       VALUES (?, ?, ?, 'usr-admin-01', 'Dr. Ananya Rao', 'ADMINISTRATOR', 'system.seed', 'institution', ?, ?, ?, 'SUCCESS', NULL, ?)`
    ).run(
      randomUUID(),
      DEFAULT_INSTITUTION_ID,
      now,
      DEFAULT_INSTITUTION_ID,
      sessionId,
      'seed-init',
      JSON.stringify({ users: seedUsers.length, rooms: rooms.length, candidates: 42 })
    );
  });

  tx();
  return true;
}
