import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  generateRoster,
  validateRoster,
  type RosterSnapshot,
} from '@seatforge/allocation-engine';
import type { AvailabilityWindow, RosterRun } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import { DEFAULT_INSTITUTION_ID, DEFAULT_POLICY } from '../db/seed';
import type { createAuthMiddleware } from '../middleware/auth';
import { writeAudit } from '../platform/audit';
import { AppError, asyncHandler, nowIsoUtc, param, parsePage } from '../platform/errors';
import { checkIdempotencyReplay, storeIdempotencyResponse } from '../platform/idempotency';
import { sanitizeText } from '../platform/security';
import { assertSessionMutable } from './sessions';

function mapWindow(r: any): AvailabilityWindow {
  return {
    id: r.id,
    userId: r.user_id,
    userName: r.user_name,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    version: r.version,
  };
}

function buildRosterSnapshot(db: Db, sessionId: string, allocationRunId: string): RosterSnapshot {
  const s = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(sessionId) as any;
  if (!s) throw new AppError('NOT_FOUND', 'Exam session not found.');
  const alloc = db
    .prepare('SELECT * FROM allocation_runs WHERE id = ? AND session_id = ?')
    .get(allocationRunId, sessionId) as any;
  if (!alloc || alloc.status !== 'SUCCEEDED') {
    throw new AppError('ROSTER_PREREQUISITE_MISSING', 'Select a succeeded allocation run before generating a roster.');
  }

  const settingsRow = db
    .prepare('SELECT policy_json FROM institution_settings WHERE institution_id = ?')
    .get(DEFAULT_INSTITUTION_ID) as { policy_json: string } | undefined;
  const policy = settingsRow ? JSON.parse(settingsRow.policy_json) : DEFAULT_POLICY;

  const roomCounts = db
    .prepare(
      `SELECT room_id, room_name, COUNT(*) as occupied_count
       FROM allocation_assignments WHERE run_id = ?
       GROUP BY room_id, room_name ORDER BY room_id ASC`
    )
    .all(allocationRunId) as Array<{ room_id: string; room_name: string; occupied_count: number }>;

  const invigilators = db
    .prepare(`SELECT id, full_name FROM users WHERE role = 'INVIGILATOR' AND status = 'ACTIVE' ORDER BY id ASC`)
    .all() as Array<{ id: string; full_name: string }>;

  const snapInvigs = invigilators.map((inv) => {
    const avail = db
      .prepare('SELECT starts_at, ends_at FROM availability_windows WHERE user_id = ? ORDER BY starts_at ASC')
      .all(inv.id) as Array<{ starts_at: string; ends_at: string }>;
    const otherDuties = db
      .prepare(
        `SELECT d.starts_at, d.ends_at
         FROM plan_version_duties d
         JOIN plan_versions pv ON pv.session_id = d.session_id AND pv.version_number = d.version_number AND pv.status = 'ACTIVE'
         WHERE d.invigilator_id = ? AND d.session_id != ?`
      )
      .all(inv.id, sessionId) as Array<{ starts_at: string; ends_at: string }>;
    return {
      userId: inv.id,
      userName: inv.full_name,
      availability: avail.map((w) => ({ startsAt: w.starts_at, endsAt: w.ends_at })),
      existingDuties: otherDuties.map((d) => ({ startsAt: d.starts_at, endsAt: d.ends_at })),
    };
  });

  return {
    schemaVersion: 1,
    session: { id: s.id, startsAt: s.starts_at, endsAt: s.ends_at },
    allocationOutputHash: alloc.output_hash,
    policy: {
      seatsPerInvigilator: policy.seatsPerInvigilator ?? 30,
      maxDutiesPerDay: policy.maxDutiesPerDay ?? 2,
      minDutyGapMinutes: policy.minDutyGapMinutes ?? 30,
    },
    rooms: roomCounts.map((r) => ({ roomId: r.room_id, roomName: r.room_name, occupiedCount: r.occupied_count })),
    invigilators: snapInvigs,
  };
}

function mapRosterRun(db: Db, r: any): RosterRun {
  const s = db.prepare('SELECT roster_input_revision FROM exam_sessions WHERE id = ?').get(r.session_id) as
    | { roster_input_revision: number }
    | undefined;
  const duties = db
    .prepare('SELECT * FROM roster_duties WHERE roster_run_id = ? ORDER BY room_name ASC, invigilator_name ASC')
    .all(r.id) as any[];
  const val = r.validation_json ? JSON.parse(r.validation_json) : null;
  return {
    id: r.id,
    sessionId: r.session_id,
    allocationRunId: r.allocation_run_id,
    status: r.status,
    stale: s ? r.input_revision !== s.roster_input_revision : true,
    snapshotHash: r.snapshot_hash ?? null,
    engineVersion: r.engine_version ?? null,
    outputHash: r.output_hash ?? null,
    manuallyAdjusted: r.manually_adjusted === 1,
    validation: val ? val.summary : null,
    duties: duties.map((d) => ({
      id: d.id,
      invigilatorId: d.invigilator_id,
      invigilatorName: d.invigilator_name,
      roomId: d.room_id,
      roomName: d.room_name,
      startsAt: d.starts_at,
      endsAt: d.ends_at,
      manual: d.manual === 1,
    })),
    shortfalls: JSON.parse(r.shortfalls_json),
    stats: r.stats_json ? JSON.parse(r.stats_json) : null,
    failure: r.failure_json ? JSON.parse(r.failure_json) : null,
    requestedBy: r.requested_by,
    queuedAt: r.queued_at,
    startedAt: r.started_at ?? null,
    finishedAt: r.finished_at ?? null,
  };
}

export function createRosterRouter(db: Db, auth: ReturnType<typeof createAuthMiddleware>) {
  const router = Router();

  // Availability windows
  router.get(
    '/availability',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR', 'INVIGILATOR'),
    asyncHandler((req, res) => {
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>);
      const isInvig = req.user!.role === 'INVIGILATOR';
      const filterUserId = isInvig ? req.user!.id : sanitizeText(req.query.userId, 64);

      const where = filterUserId ? 'aw.user_id = ?' : '1=1';
      const params = filterUserId ? [filterUserId] : [];
      const total = (db.prepare(`SELECT COUNT(*) as c FROM availability_windows aw WHERE ${where}`).get(...params) as { c: number }).c;
      const rows = db
        .prepare(
          `SELECT aw.*, u.full_name as user_name
           FROM availability_windows aw JOIN users u ON u.id = aw.user_id
           WHERE ${where}
           ORDER BY aw.starts_at ASC, u.full_name ASC
           LIMIT ? OFFSET ?`
        )
        .all(...params, pageSize, offset);
      res.json({ items: rows.map(mapWindow), page, pageSize, total });
    })
  );

  router.post(
    '/availability',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR', 'INVIGILATOR'),
    asyncHandler((req, res) => {
      const targetUserId = req.user!.role === 'INVIGILATOR' ? req.user!.id : sanitizeText(req.body?.userId, 64);
      const startMs = Date.parse(String(req.body?.startsAt ?? ''));
      const endMs = Date.parse(String(req.body?.endsAt ?? ''));
      if (!targetUserId || Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
        throw new AppError('VALIDATION_FAILED', 'Invigilator and valid start/end timestamps are required.');
      }
      const startsAt = new Date(startMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
      const endsAt = new Date(endMs).toISOString().replace(/\.\d{3}Z$/, 'Z');

      const overlap = db
        .prepare(
          `SELECT id FROM availability_windows
           WHERE user_id = ? AND starts_at < ? AND ends_at > ?`
        )
        .get(targetUserId, endsAt, startsAt);
      if (overlap) {
        throw new AppError('AVAILABILITY_OVERLAP', 'This window overlaps an existing availability window.');
      }

      const id = randomUUID();
      const now = nowIsoUtc();
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO availability_windows (id, institution_id, user_id, starts_at, ends_at, version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
        ).run(id, DEFAULT_INSTITUTION_ID, targetUserId, startsAt, endsAt, now, now);
        db.prepare(`UPDATE exam_sessions SET roster_input_revision = roster_input_revision + 1 WHERE status != 'ARCHIVED'`).run();
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'availability.create',
          entityType: 'availability_window',
          entityId: id,
          requestId: String(res.locals.requestId ?? ''),
          after: { userId: targetUserId, startsAt, endsAt },
        });
      });
      tx();

      const row = db
        .prepare('SELECT aw.*, u.full_name as user_name FROM availability_windows aw JOIN users u ON u.id = aw.user_id WHERE aw.id = ?')
        .get(id);
      res.status(201).json(mapWindow(row));
    })
  );

  router.delete(
    '/availability/:windowId',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR', 'INVIGILATOR'),
    asyncHandler((req, res) => {
      const existing = db.prepare('SELECT * FROM availability_windows WHERE id = ?').get(req.params.windowId) as any;
      if (!existing) throw new AppError('NOT_FOUND', 'Availability window not found.');
      if (req.user!.role === 'INVIGILATOR' && existing.user_id !== req.user!.id) {
        throw new AppError('FORBIDDEN', 'You can only delete your own availability windows.');
      }
      db.prepare('DELETE FROM availability_windows WHERE id = ?').run(existing.id);
      db.prepare(`UPDATE exam_sessions SET roster_input_revision = roster_input_revision + 1 WHERE status != 'ARCHIVED'`).run();
      res.status(204).end();
    })
  );

  // Roster runs
  router.post(
    '/sessions/:sessionId/roster-runs',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const replay = checkIdempotencyReplay(db, req, res, req.user!.id);
      if (replay.replayed) return;

      const s = assertSessionMutable(db, param(req.params.sessionId));
      const allocationRunId = sanitizeText(req.body?.allocationRunId, 64);
      const snapshot = buildRosterSnapshot(db, s.id, allocationRunId);
      const now = nowIsoUtc();

      const output = generateRoster(snapshot);
      const valReport = validateRoster(snapshot, output);
      const runId = randomUUID();

      const validationPayload = {
        summary: {
          result: valReport.result,
          validatorVersion: valReport.validatorVersion,
          checkedAt: now,
          violationCount: valReport.violations.length,
        },
        violations: valReport.violations,
      };

      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO roster_runs (
             id, session_id, allocation_run_id, status, input_revision, snapshot_json, snapshot_hash,
             engine_version, output_hash, manually_adjusted, validation_json, shortfalls_json, stats_json,
             failure_json, requested_by, queued_at, started_at, finished_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, NULL, ?, ?, ?, ?)`
        ).run(
          runId,
          s.id,
          allocationRunId,
          output.status,
          s.roster_input_revision,
          JSON.stringify(snapshot),
          output.snapshotHash,
          output.engineVersion,
          output.outputHash,
          JSON.stringify(validationPayload),
          JSON.stringify(output.shortfalls),
          JSON.stringify(output.stats),
          req.user!.fullName,
          now,
          now,
          now
        );

        const insDuty = db.prepare(
          `INSERT INTO roster_duties (id, roster_run_id, invigilator_id, invigilator_name, room_id, room_name, starts_at, ends_at, manual)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
        );
        for (const d of output.duties) {
          insDuty.run(randomUUID(), runId, d.invigilatorId, d.invigilatorName, d.roomId, d.roomName, d.startsAt, d.endsAt);
        }

        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'roster_run.execute',
          entityType: 'roster_run',
          entityId: runId,
          sessionId: s.id,
          requestId: String(res.locals.requestId ?? ''),
          after: { status: output.status, duties: output.duties.length, shortfalls: output.shortfalls.length },
        });
      });
      tx();

      const body = mapRosterRun(db, db.prepare('SELECT * FROM roster_runs WHERE id = ?').get(runId));
      storeIdempotencyResponse(db, req, req.user!.id, replay.key, replay.requestHash, 201, body);
      res.status(201).json(body);
    })
  );

  router.get(
    '/sessions/:sessionId/roster-runs',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>);
      const total = (db.prepare('SELECT COUNT(*) as c FROM roster_runs WHERE session_id = ?').get(req.params.sessionId) as { c: number }).c;
      const rows = db
        .prepare('SELECT * FROM roster_runs WHERE session_id = ? ORDER BY queued_at DESC LIMIT ? OFFSET ?')
        .all(req.params.sessionId, pageSize, offset);
      res.json({ items: rows.map((r) => mapRosterRun(db, r)), page, pageSize, total });
    })
  );

  router.get(
    '/sessions/:sessionId/roster-runs/:rosterRunId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const row = db
        .prepare('SELECT * FROM roster_runs WHERE id = ? AND session_id = ?')
        .get(req.params.rosterRunId, req.params.sessionId);
      if (!row) throw new AppError('NOT_FOUND', 'Roster run not found.');
      res.json(mapRosterRun(db, row));
    })
  );

  // Manual duty override (validated against conflicts)
  router.post(
    '/sessions/:sessionId/roster-runs/:rosterRunId/duties',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      assertSessionMutable(db, param(req.params.sessionId));
      const run = db
        .prepare('SELECT * FROM roster_runs WHERE id = ? AND session_id = ?')
        .get(req.params.rosterRunId, req.params.sessionId) as any;
      if (!run) throw new AppError('NOT_FOUND', 'Roster run not found.');

      const invigilatorId = sanitizeText(req.body?.invigilatorId, 64);
      const roomId = sanitizeText(req.body?.roomId, 64);
      const inv = db
        .prepare(`SELECT id, full_name FROM users WHERE id = ? AND role = 'INVIGILATOR' AND status = 'ACTIVE'`)
        .get(invigilatorId) as { id: string; full_name: string } | undefined;
      if (!inv) throw new AppError('VALIDATION_FAILED', 'Valid active invigilator required.');

      const room = db.prepare('SELECT id, name FROM rooms WHERE id = ?').get(roomId) as { id: string; name: string } | undefined;
      if (!room) throw new AppError('VALIDATION_FAILED', 'Valid room required.');

      const snapshot = JSON.parse(run.snapshot_json) as RosterSnapshot;
      const existingDuties = db
        .prepare('SELECT * FROM roster_duties WHERE roster_run_id = ?')
        .all(run.id) as any[];
      const candidateDuties = [
        ...existingDuties.map((d) => ({
          invigilatorId: d.invigilator_id,
          invigilatorName: d.invigilator_name,
          roomId: d.room_id,
          roomName: d.room_name,
          startsAt: d.starts_at,
          endsAt: d.ends_at,
        })),
        {
          invigilatorId: inv.id,
          invigilatorName: inv.full_name,
          roomId: room.id,
          roomName: room.name,
          startsAt: snapshot.session.startsAt,
          endsAt: snapshot.session.endsAt,
        },
      ];

      const check = validateRoster(snapshot, { duties: candidateDuties });
      const hardViolations = check.violations.filter((v) => v.code !== 'STAFFING_SHORTFALL');
      if (hardViolations.length > 0) {
        throw new AppError(
          'ROSTER_CONFLICT',
          hardViolations[0]!.message,
          hardViolations.map((v) => ({ code: v.code, message: v.message }))
        );
      }

      const shortfalls = snapshot.rooms
        .map((r) => {
          const reqCount = Math.max(1, Math.ceil(r.occupiedCount / Math.max(1, snapshot.policy.seatsPerInvigilator)));
          const assigned = candidateDuties.filter((d) => d.roomId === r.roomId).length;
          return assigned < reqCount ? { roomId: r.roomId, roomName: r.roomName, required: reqCount, assigned, shortfall: reqCount - assigned } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const now = nowIsoUtc();
      db.transaction(() => {
        db.prepare(
          `INSERT INTO roster_duties (id, roster_run_id, invigilator_id, invigilator_name, room_id, room_name, starts_at, ends_at, manual)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
        ).run(randomUUID(), run.id, inv.id, inv.full_name, room.id, room.name, snapshot.session.startsAt, snapshot.session.endsAt);

        db.prepare(
          `UPDATE roster_runs SET manually_adjusted = 1, status = ?, shortfalls_json = ?, validation_json = ? WHERE id = ?`
        ).run(
          shortfalls.length === 0 ? 'SUCCEEDED' : 'INFEASIBLE',
          JSON.stringify(shortfalls),
          JSON.stringify({
            summary: { result: check.result, validatorVersion: check.validatorVersion, checkedAt: now, violationCount: check.violations.length },
            violations: check.violations,
          }),
          run.id
        );
      })();

      res.json(mapRosterRun(db, db.prepare('SELECT * FROM roster_runs WHERE id = ?').get(run.id)));
    })
  );

  router.delete(
    '/sessions/:sessionId/roster-runs/:rosterRunId/duties/:dutyId',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      assertSessionMutable(db, param(req.params.sessionId));
      const run = db
        .prepare('SELECT * FROM roster_runs WHERE id = ? AND session_id = ?')
        .get(req.params.rosterRunId, req.params.sessionId) as any;
      if (!run) throw new AppError('NOT_FOUND', 'Roster run not found.');

      db.prepare('DELETE FROM roster_duties WHERE id = ? AND roster_run_id = ?').run(req.params.dutyId, run.id);
      const snapshot = JSON.parse(run.snapshot_json) as RosterSnapshot;
      const remaining = (db.prepare('SELECT * FROM roster_duties WHERE roster_run_id = ?').all(run.id) as any[]).map((d) => ({
        invigilatorId: d.invigilator_id,
        invigilatorName: d.invigilator_name,
        roomId: d.room_id,
        roomName: d.room_name,
        startsAt: d.starts_at,
        endsAt: d.ends_at,
      }));
      const check = validateRoster(snapshot, { duties: remaining });
      const shortfalls = snapshot.rooms
        .map((r) => {
          const reqCount = Math.max(1, Math.ceil(r.occupiedCount / Math.max(1, snapshot.policy.seatsPerInvigilator)));
          const assigned = remaining.filter((d) => d.roomId === r.roomId).length;
          return assigned < reqCount ? { roomId: r.roomId, roomName: r.roomName, required: reqCount, assigned, shortfall: reqCount - assigned } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      db.prepare(
        `UPDATE roster_runs SET manually_adjusted = 1, status = ?, shortfalls_json = ?, validation_json = ? WHERE id = ?`
      ).run(
        shortfalls.length === 0 ? 'SUCCEEDED' : 'INFEASIBLE',
        JSON.stringify(shortfalls),
        JSON.stringify({
          summary: { result: check.result, validatorVersion: check.validatorVersion, checkedAt: nowIsoUtc(), violationCount: check.violations.length },
          violations: check.violations,
        }),
        run.id
      );

      res.json(mapRosterRun(db, db.prepare('SELECT * FROM roster_runs WHERE id = ?').get(run.id)));
    })
  );

  return router;
}
