import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { ExamSession, Subject } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import { DEFAULT_INSTITUTION_ID, DEFAULT_POLICY } from '../db/seed';
import type { createAuthMiddleware } from '../middleware/auth';
import { writeAudit } from '../platform/audit';
import { AppError, asyncHandler, nowIsoUtc, param, parsePage } from '../platform/errors';
import { sanitizeText } from '../platform/security';
import { buildPipelineForSession } from './dashboard';

function mapSession(db: Db, r: any): ExamSession {
  const count = (db.prepare('SELECT COUNT(*) as c FROM candidates WHERE session_id = ?').get(r.id) as { c: number }).c;
  return {
    id: r.id,
    name: r.name,
    examDate: r.exam_date,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    status: r.status,
    activeVersionNumber: r.active_version_number ?? null,
    draftVersionNumber: r.draft_version_number ?? null,
    candidateCount: count,
    version: r.version,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapSubject(db: Db, r: any): Subject {
  const count = (
    db.prepare('SELECT COUNT(*) as c FROM candidates WHERE session_id = ? AND subject_id = ?').get(r.session_id, r.id) as { c: number }
  ).c;
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    durationMinutes: r.duration_minutes,
    candidateCount: count,
    version: r.version,
  };
}

export function assertSessionMutable(db: Db, sessionId: string, allowDraft = true): any {
  const s = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(sessionId) as any;
  if (!s) throw new AppError('NOT_FOUND', 'Exam session not found.');
  if (s.status === 'ARCHIVED') {
    throw new AppError('SESSION_ARCHIVED', 'This exam session is archived and read-only.');
  }
  if (s.active_version_number !== null && (!allowDraft || s.draft_version_number === null)) {
    throw new AppError(
      'SESSION_PUBLISHED_LOCKED',
      'This session has an active published version. Start a new draft version before editing.'
    );
  }
  return s;
}

export function createSessionsRouter(db: Db, auth: ReturnType<typeof createAuthMiddleware>) {
  const router = Router();

  router.get(
    '/sessions',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'),
    asyncHandler((req, res) => {
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>);
      const status = sanitizeText(req.query.status, 32);
      const search = sanitizeText(req.query.search, 100).toLowerCase();

      const where: string[] = ['1=1'];
      const params: unknown[] = [];

      if (req.user!.role === 'VIEWER_AUDITOR') {
        where.push('active_version_number IS NOT NULL');
      }
      if (status) {
        where.push('status = ?');
        params.push(status);
      }
      if (search) {
        where.push('LOWER(name) LIKE ?');
        params.push(`%${search}%`);
      }
      const whereSql = where.join(' AND ');
      const total = (db.prepare(`SELECT COUNT(*) as c FROM exam_sessions WHERE ${whereSql}`).get(...params) as { c: number }).c;
      const rows = db
        .prepare(`SELECT * FROM exam_sessions WHERE ${whereSql} ORDER BY exam_date DESC, created_at DESC LIMIT ? OFFSET ?`)
        .all(...params, pageSize, offset);
      res.json({ items: rows.map((r) => mapSession(db, r)), page, pageSize, total });
    })
  );

  router.post(
    '/sessions',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const name = sanitizeText(req.body?.name, 160);
      const startsAt = sanitizeText(req.body?.startsAt, 40);
      const endsAt = sanitizeText(req.body?.endsAt, 40);
      const startMs = Date.parse(startsAt);
      const endMs = Date.parse(endsAt);

      if (!name || Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
        throw new AppError('VALIDATION_FAILED', 'Session name and valid start/end timestamps are required.', [
          ...(!name ? [{ field: 'name', message: 'Enter a session name.' }] : []),
          ...(Number.isNaN(startMs) ? [{ field: 'startsAt', message: 'Provide a valid start time.' }] : []),
          ...(Number.isNaN(endMs) || endMs <= startMs ? [{ field: 'endsAt', message: 'End time must be after start time.' }] : []),
        ]);
      }

      const normStart = new Date(startMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
      const normEnd = new Date(endMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
      const examDate = normStart.slice(0, 10);

      const dup = db
        .prepare('SELECT id FROM exam_sessions WHERE institution_id = ? AND name = ? AND exam_date = ?')
        .get(DEFAULT_INSTITUTION_ID, name, examDate);
      if (dup) throw new AppError('SESSION_DUPLICATE', 'A session with that name and date already exists.');

      const id = randomUUID();
      const now = nowIsoUtc();
      const settingsRow = db
        .prepare('SELECT policy_json FROM institution_settings WHERE institution_id = ?')
        .get(DEFAULT_INSTITUTION_ID) as { policy_json: string } | undefined;
      const policy = settingsRow ? JSON.parse(settingsRow.policy_json) : DEFAULT_POLICY;

      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO exam_sessions (id, institution_id, name, exam_date, starts_at, ends_at, status, allocation_input_revision, roster_input_revision, version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'DRAFT', 1, 1, 1, ?, ?)`
        ).run(id, DEFAULT_INSTITUTION_ID, name, examDate, normStart, normEnd, now, now);

        db.prepare(
          `INSERT INTO allocation_configs (session_id, subject_rooms_json, rules_json, weights_json, version, updated_at)
           VALUES (?, '[]', ?, ?, 1, ?)`
        ).run(
          id,
          JSON.stringify([
            { id: 'rule-same-group', type: 'SAME_GROUP', severity: policy.sameGroupSeverity ?? 'HARD', radius: policy.separationRadius ?? 1, candidateIdA: null, candidateIdB: null },
            { id: 'rule-same-subject', type: 'SAME_SUBJECT', severity: policy.sameSubjectSeverity ?? 'SOFT', radius: policy.separationRadius ?? 1, candidateIdA: null, candidateIdB: null },
          ]),
          JSON.stringify(policy.softWeights ?? DEFAULT_POLICY.softWeights),
          now
        );

        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'session.create',
          entityType: 'exam_session',
          entityId: id,
          sessionId: id,
          requestId: String(res.locals.requestId ?? ''),
          after: { name, examDate, startsAt: normStart, endsAt: normEnd },
        });
      });
      tx();

      res.status(201).json(mapSession(db, db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(id)));
    })
  );

  router.get(
    '/sessions/:sessionId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'),
    asyncHandler((req, res) => {
      const row = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(req.params.sessionId) as any;
      if (!row) throw new AppError('NOT_FOUND', 'Exam session not found.');
      if (req.user!.role === 'VIEWER_AUDITOR' && row.active_version_number === null) {
        throw new AppError('NOT_FOUND', 'Exam session not found.');
      }
      res.setHeader('ETag', `W/"${row.version}"`);
      res.json(mapSession(db, row));
    })
  );

  router.patch(
    '/sessions/:sessionId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const existing = assertSessionMutable(db, param(req.params.sessionId));
      const name = req.body?.name !== undefined ? sanitizeText(req.body.name, 160) : existing.name;
      const startsAt = req.body?.startsAt ? new Date(Date.parse(req.body.startsAt)).toISOString().replace(/\.\d{3}Z$/, 'Z') : existing.starts_at;
      const endsAt = req.body?.endsAt ? new Date(Date.parse(req.body.endsAt)).toISOString().replace(/\.\d{3}Z$/, 'Z') : existing.ends_at;
      if (!name || Date.parse(endsAt) <= Date.parse(startsAt)) {
        throw new AppError('VALIDATION_FAILED', 'Valid name and time range are required.');
      }
      const examDate = startsAt.slice(0, 10);
      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE exam_sessions SET name = ?, exam_date = ?, starts_at = ?, ends_at = ?,
           allocation_input_revision = allocation_input_revision + 1,
           roster_input_revision = roster_input_revision + 1,
           version = version + 1, updated_at = ? WHERE id = ?`
        ).run(name, examDate, startsAt, endsAt, nowIsoUtc(), existing.id);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'session.update',
          entityType: 'exam_session',
          entityId: existing.id,
          sessionId: existing.id,
          requestId: String(res.locals.requestId ?? ''),
          before: { name: existing.name, startsAt: existing.starts_at, endsAt: existing.ends_at },
          after: { name, startsAt, endsAt },
        });
      });
      tx();
      res.json(mapSession(db, db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(existing.id)));
    })
  );

  router.post(
    '/sessions/:sessionId/archive',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const existing = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(req.params.sessionId) as any;
      if (!existing) throw new AppError('NOT_FOUND', 'Exam session not found.');
      const tx = db.transaction(() => {
        db.prepare(`UPDATE exam_sessions SET status = 'ARCHIVED', version = version + 1, updated_at = ? WHERE id = ?`).run(
          nowIsoUtc(),
          existing.id
        );
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'session.archive',
          entityType: 'exam_session',
          entityId: existing.id,
          sessionId: existing.id,
          requestId: String(res.locals.requestId ?? ''),
        });
      });
      tx();
      res.json(mapSession(db, db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(existing.id)));
    })
  );

  router.get(
    '/sessions/:sessionId/pipeline',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const pipeline = buildPipelineForSession(db, param(req.params.sessionId));
      if (!pipeline) throw new AppError('NOT_FOUND', 'Exam session not found.');
      res.json(pipeline);
    })
  );

  // Subjects
  router.get(
    '/sessions/:sessionId/subjects',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'),
    asyncHandler((req, res) => {
      const s = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(req.params.sessionId) as any;
      if (!s || (req.user!.role === 'VIEWER_AUDITOR' && s.active_version_number === null)) {
        throw new AppError('NOT_FOUND', 'Exam session not found.');
      }
      const rows = db.prepare('SELECT * FROM subjects WHERE session_id = ? ORDER BY code ASC').all(s.id);
      res.json({ items: rows.map((r) => mapSubject(db, r)) });
    })
  );

  router.post(
    '/sessions/:sessionId/subjects',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const s = assertSessionMutable(db, param(req.params.sessionId));
      const code = sanitizeText(req.body?.code, 32).toUpperCase();
      const name = sanitizeText(req.body?.name, 140);
      const duration = Math.trunc(Number(req.body?.durationMinutes ?? 180));
      if (!code || !name || duration < 15 || duration > 480) {
        throw new AppError('VALIDATION_FAILED', 'Subject code, name, and duration (15-480 min) are required.');
      }
      const dup = db.prepare('SELECT id FROM subjects WHERE session_id = ? AND code = ?').get(s.id, code);
      if (dup) throw new AppError('SUBJECT_CODE_EXISTS', `Subject code ${code} already exists in this session.`);

      const id = randomUUID();
      const now = nowIsoUtc();
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO subjects (id, session_id, code, name, duration_minutes, version, created_at)
           VALUES (?, ?, ?, ?, ?, 1, ?)`
        ).run(id, s.id, code, name, duration, now);
        db.prepare(
          `UPDATE exam_sessions SET allocation_input_revision = allocation_input_revision + 1, updated_at = ? WHERE id = ?`
        ).run(now, s.id);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'subject.create',
          entityType: 'subject',
          entityId: id,
          sessionId: s.id,
          requestId: String(res.locals.requestId ?? ''),
          after: { code, name, durationMinutes: duration },
        });
      });
      tx();
      res.status(201).json(mapSubject(db, db.prepare('SELECT * FROM subjects WHERE id = ?').get(id)));
    })
  );

  router.patch(
    '/sessions/:sessionId/subjects/:subjectId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const s = assertSessionMutable(db, param(req.params.sessionId));
      const existing = db
        .prepare('SELECT * FROM subjects WHERE id = ? AND session_id = ?')
        .get(req.params.subjectId, s.id) as any;
      if (!existing) throw new AppError('NOT_FOUND', 'Subject not found.');
      const name = req.body?.name !== undefined ? sanitizeText(req.body.name, 140) : existing.name;
      const duration = req.body?.durationMinutes !== undefined ? Math.trunc(Number(req.body.durationMinutes)) : existing.duration_minutes;
      if (!name || duration < 15 || duration > 480) {
        throw new AppError('VALIDATION_FAILED', 'Valid name and duration (15-480 min) are required.');
      }
      db.prepare('UPDATE subjects SET name = ?, duration_minutes = ?, version = version + 1 WHERE id = ?').run(name, duration, existing.id);
      res.json(mapSubject(db, db.prepare('SELECT * FROM subjects WHERE id = ?').get(existing.id)));
    })
  );

  router.delete(
    '/sessions/:sessionId/subjects/:subjectId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const s = assertSessionMutable(db, param(req.params.sessionId));
      const used = (
        db.prepare('SELECT COUNT(*) as c FROM candidates WHERE session_id = ? AND subject_id = ?').get(s.id, req.params.subjectId) as { c: number }
      ).c;
      if (used > 0) throw new AppError('SUBJECT_IN_USE', 'Cannot delete a subject that still has enrolled candidates.');
      const info = db.prepare('DELETE FROM subjects WHERE id = ? AND session_id = ?').run(req.params.subjectId, s.id);
      if (info.changes === 0) throw new AppError('NOT_FOUND', 'Subject not found.');
      res.status(204).end();
    })
  );

  return router;
}
