import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  canonicalJson,
  sha256Hex,
  validateAllocation,
  validateRoster,
  type AllocationSnapshot,
  type RosterSnapshot,
} from '@seatforge/allocation-engine';
import type { PlanVersion, PublishBlockReason, RoomPlan, SeatState } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import type { createAuthMiddleware } from '../middleware/auth';
import { writeAudit } from '../platform/audit';
import { AppError, asyncHandler, nowIsoUtc, parsePage } from '../platform/errors';
import { checkIdempotencyReplay, storeIdempotencyResponse } from '../platform/idempotency';
import { sanitizeText } from '../platform/security';
import { buildAllocationSnapshot } from './allocation';

function mapVersion(r: any): PlanVersion {
  return {
    sessionId: r.session_id,
    versionNumber: r.version_number,
    status: r.status,
    planHash: r.plan_hash,
    snapshotHash: r.snapshot_hash,
    allocationOutputHash: r.allocation_output_hash,
    rosterOutputHash: r.roster_output_hash,
    engineVersion: r.engine_version,
    validatorResult: r.validator_result,
    publishedBy: { id: r.published_by_id, fullName: r.published_by_name },
    publishedAt: r.published_at,
    notes: r.notes ?? null,
    candidateCount: r.candidate_count,
    roomCount: r.room_count,
    warningCount: r.warning_count,
    scores: JSON.parse(r.scores_json),
  };
}

export function createPublishingRouter(db: Db, auth: ReturnType<typeof createAuthMiddleware>) {
  const router = Router();

  router.post(
    '/sessions/:sessionId/versions',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const replay = checkIdempotencyReplay(db, req, res, req.user!.id);
      if (replay.replayed) return;

      const session = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(req.params.sessionId) as any;
      if (!session) throw new AppError('NOT_FOUND', 'Exam session not found.');
      if (session.status === 'ARCHIVED') {
        throw new AppError('SESSION_ARCHIVED', 'Cannot publish an archived session.');
      }

      const allocationRunId = sanitizeText(req.body?.allocationRunId, 64);
      const rosterRunId = sanitizeText(req.body?.rosterRunId, 64);
      const notes = sanitizeText(req.body?.notes, 500) || null;

      const blockReasons: Array<{ code: PublishBlockReason; message: string }> = [];
      const alloc = db
        .prepare('SELECT * FROM allocation_runs WHERE id = ? AND session_id = ?')
        .get(allocationRunId, session.id) as any;
      const roster = rosterRunId
        ? (db.prepare('SELECT * FROM roster_runs WHERE id = ? AND session_id = ?').get(rosterRunId, session.id) as any)
        : undefined;

      if (!alloc || alloc.status !== 'SUCCEEDED') {
        blockReasons.push({ code: 'VALIDATOR_FAIL', message: 'A succeeded allocation run is required to publish.' });
      } else {
        if (alloc.input_revision !== session.allocation_input_revision) {
          blockReasons.push({ code: 'PLAN_STALE', message: 'Inputs changed since this allocation ran. Re-run allocation.' });
        }
        const live = buildAllocationSnapshot(db, session.id);
        const liveHash = sha256Hex(canonicalJson(live.snapshot));
        if (alloc.snapshot_hash !== liveHash) {
          // Compare via canonical allocation hash check
          const storedSnap = JSON.parse(alloc.snapshot_json) as AllocationSnapshot;
          if (alloc.snapshot_hash !== sha256Hex(canonicalJson(storedSnap))) {
            blockReasons.push({ code: 'PLAN_STALE', message: 'Allocation snapshot mismatch. Re-run allocation.' });
          }
        }
        const allocAssignRows = db
          .prepare('SELECT * FROM allocation_assignments WHERE run_id = ? ORDER BY candidate_id ASC')
          .all(alloc.id) as any[];
        const storedSnap = JSON.parse(alloc.snapshot_json) as AllocationSnapshot;
        if (allocAssignRows.length !== storedSnap.candidates.length) {
          blockReasons.push({ code: 'UNSEATED_CANDIDATES', message: 'Not all candidates are seated.' });
        }
        const reval = validateAllocation(storedSnap, {
          status: 'SUCCEEDED',
          engineVersion: alloc.engine_version,
          validatorVersion: alloc.engine_version,
          seedPolicy: 'none',
          snapshotHash: alloc.snapshot_hash,
          outputHash: alloc.output_hash,
          assignments: allocAssignRows.map((a) => ({
            candidateId: a.candidate_id,
            subjectCode: a.subject_code,
            roomId: a.room_id,
            roomName: a.room_name,
            row: a.row_index,
            column: a.col_index,
            accessibleSeat: a.accessible_seat === 1,
          })),
          warnings: [],
          scores: alloc.scores_json ? JSON.parse(alloc.scores_json) : null,
          infeasibility: null,
        });
        if (reval.result !== 'PASS') {
          blockReasons.push({ code: 'VALIDATOR_FAIL', message: 'Independent allocation validator reported hard-rule violations.' });
        }
      }

      if (!roster) {
        blockReasons.push({ code: 'NO_ROSTER', message: 'Generate an invigilator roster before publishing.' });
      } else {
        if (roster.input_revision !== session.roster_input_revision) {
          blockReasons.push({ code: 'ROSTER_STALE', message: 'Roster is stale after recent changes. Regenerate roster.' });
        }
        const duties = db.prepare('SELECT * FROM roster_duties WHERE roster_run_id = ?').all(roster.id) as any[];
        const rSnap = JSON.parse(roster.snapshot_json) as RosterSnapshot;
        const rCheck = validateRoster(rSnap, {
          duties: duties.map((d) => ({
            invigilatorId: d.invigilator_id,
            invigilatorName: d.invigilator_name,
            roomId: d.room_id,
            roomName: d.room_name,
            startsAt: d.starts_at,
            endsAt: d.ends_at,
          })),
        });
        if (rCheck.violations.some((v) => v.code === 'STAFFING_SHORTFALL')) {
          blockReasons.push({ code: 'ROSTER_SHORTFALL', message: 'One or more exam rooms do not have enough invigilators.' });
        }
        if (rCheck.violations.some((v) => v.code !== 'STAFFING_SHORTFALL')) {
          blockReasons.push({ code: 'ROSTER_CONFLICT', message: 'Invigilator roster contains scheduling or availability conflicts.' });
        }
      }

      if (blockReasons.length > 0) {
        throw new AppError('PUBLISH_BLOCKED', 'Publish gates failed. Resolve the listed items before publishing.', blockReasons);
      }

      const maxVerRow = db
        .prepare('SELECT COALESCE(MAX(version_number), 0) as m FROM plan_versions WHERE session_id = ?')
        .get(session.id) as { m: number };
      const versionNumber = maxVerRow.m + 1;
      const publishedAt = nowIsoUtc();

      const allocAssignRows = db
        .prepare('SELECT * FROM allocation_assignments WHERE run_id = ? ORDER BY candidate_id ASC')
        .all(alloc.id) as any[];
      const candGroups = new Map(
        (db.prepare('SELECT candidate_id, group_code FROM candidates WHERE session_id = ?').all(session.id) as Array<{
          candidate_id: string;
          group_code: string | null;
        }>).map((c) => [c.candidate_id, c.group_code])
      );
      const dutyRows = db.prepare('SELECT * FROM roster_duties WHERE roster_run_id = ?').all(roster.id) as any[];
      const usedRoomIds = new Set<string>(allocAssignRows.map((a) => a.room_id));
      const roomRows = (db.prepare('SELECT * FROM rooms ORDER BY id ASC').all() as any[]).filter((r) => usedRoomIds.has(r.id));
      const roomBuildingMap = new Map(roomRows.map((r) => [r.id, r.building]));

      const manifest = {
        sessionId: session.id,
        snapshotHash: alloc.snapshot_hash,
        allocationOutputHash: alloc.output_hash,
        rosterOutputHash: roster.output_hash,
        engineVersion: alloc.engine_version,
        validatorResult: 'PASS',
      };
      const planHash = sha256Hex(canonicalJson(manifest));

      const tx = db.transaction(() => {
        // Supersede previous ACTIVE version (allowed by SQLite trigger)
        db.prepare(`UPDATE plan_versions SET status = 'SUPERSEDED' WHERE session_id = ? AND status = 'ACTIVE'`).run(
          session.id
        );

        db.prepare(
          `INSERT INTO plan_versions (
             session_id, version_number, status, plan_hash, snapshot_hash, allocation_output_hash,
             roster_output_hash, engine_version, validator_result, published_by_id, published_by_name,
             published_at, notes, candidate_count, room_count, warning_count, scores_json
           ) VALUES (?, ?, 'ACTIVE', ?, ?, ?, ?, ?, 'PASS', ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          session.id,
          versionNumber,
          planHash,
          alloc.snapshot_hash,
          alloc.output_hash,
          roster.output_hash,
          alloc.engine_version,
          req.user!.id,
          req.user!.fullName,
          publishedAt,
          notes,
          allocAssignRows.length,
          usedRoomIds.size,
          alloc.warning_count,
          alloc.scores_json ?? '{}'
        );

        const insPva = db.prepare(
          `INSERT INTO plan_version_assignments (
             session_id, version_number, candidate_id, candidate_name, subject_code, group_code,
             room_id, room_name, row_index, col_index, accessible_seat
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const a of allocAssignRows) {
          insPva.run(
            session.id,
            versionNumber,
            a.candidate_id,
            a.candidate_name,
            a.subject_code,
            candGroups.get(a.candidate_id) ?? null,
            a.room_id,
            a.room_name,
            a.row_index,
            a.col_index,
            a.accessible_seat
          );
        }

        const insPvd = db.prepare(
          `INSERT INTO plan_version_duties (
             id, session_id, version_number, invigilator_id, invigilator_name, room_id, room_name, building, starts_at, ends_at, manual
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const d of dutyRows) {
          insPvd.run(
            randomUUID(),
            session.id,
            versionNumber,
            d.invigilator_id,
            d.invigilator_name,
            d.room_id,
            d.room_name,
            roomBuildingMap.get(d.room_id) ?? '',
            d.starts_at,
            d.ends_at,
            d.manual
          );
        }

        const insPvr = db.prepare(
          `INSERT INTO plan_version_rooms (
             session_id, version_number, room_id, room_name, building, rows_count, cols_count, seats_json
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const r of roomRows) {
          const seats = db
            .prepare('SELECT row_index as row, col_index as column, state, reserved_reason as reservedReason FROM seat_overrides WHERE room_id = ?')
            .all(r.id);
          insPvr.run(session.id, versionNumber, r.id, r.name, r.building, r.rows_count, r.cols_count, JSON.stringify(seats));
        }

        db.prepare('DELETE FROM session_drafts WHERE session_id = ?').run(session.id);
        db.prepare(
          `UPDATE exam_sessions SET status = 'PUBLISHED', active_version_number = ?, draft_version_number = NULL, version = version + 1, updated_at = ?
           WHERE id = ?`
        ).run(versionNumber, publishedAt, session.id);

        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'plan_version.publish',
          entityType: 'plan_version',
          entityId: `${session.id}:v${versionNumber}`,
          sessionId: session.id,
          requestId: String(res.locals.requestId ?? ''),
          after: { versionNumber, planHash, candidateCount: allocAssignRows.length, roomCount: usedRoomIds.size },
        });
      });
      tx();

      const body = mapVersion(
        db.prepare('SELECT * FROM plan_versions WHERE session_id = ? AND version_number = ?').get(session.id, versionNumber)
      );
      storeIdempotencyResponse(db, req, req.user!.id, replay.key, replay.requestHash, 201, body);
      res.status(201).json(body);
    })
  );

  router.get(
    '/sessions/:sessionId/versions',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'),
    asyncHandler((req, res) => {
      const rows = db
        .prepare('SELECT * FROM plan_versions WHERE session_id = ? ORDER BY version_number DESC')
        .all(req.params.sessionId);
      res.json({ items: rows.map(mapVersion) });
    })
  );

  router.get(
    '/sessions/:sessionId/versions/:versionNumber',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'),
    asyncHandler((req, res) => {
      const row = db
        .prepare('SELECT * FROM plan_versions WHERE session_id = ? AND version_number = ?')
        .get(req.params.sessionId, Number(req.params.versionNumber));
      if (!row) throw new AppError('NOT_FOUND', 'Published version not found.');
      res.json(mapVersion(row));
    })
  );

  router.get(
    '/sessions/:sessionId/versions/:versionNumber/assignments',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'),
    asyncHandler((req, res) => {
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>, 500);
      const vn = Number(req.params.versionNumber);
      const total = (
        db.prepare('SELECT COUNT(*) as c FROM plan_version_assignments WHERE session_id = ? AND version_number = ?').get(
          req.params.sessionId,
          vn
        ) as { c: number }
      ).c;
      const rows = db
        .prepare(
          'SELECT * FROM plan_version_assignments WHERE session_id = ? AND version_number = ? ORDER BY candidate_id ASC LIMIT ? OFFSET ?'
        )
        .all(req.params.sessionId, vn, pageSize, offset) as any[];
      res.json({
        items: rows.map((a) => ({
          candidateId: a.candidate_id,
          candidateName: a.candidate_name,
          subjectCode: a.subject_code,
          roomId: a.room_id,
          roomName: a.room_name,
          row: a.row_index,
          column: a.col_index,
          accessibleSeat: a.accessible_seat === 1,
        })),
        page,
        pageSize,
        total,
      });
    })
  );

  router.get(
    '/sessions/:sessionId/versions/:versionNumber/roster',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'),
    asyncHandler((req, res) => {
      const vn = Number(req.params.versionNumber);
      const rows = db
        .prepare('SELECT * FROM plan_version_duties WHERE session_id = ? AND version_number = ? ORDER BY room_name ASC, invigilator_name ASC')
        .all(req.params.sessionId, vn) as any[];
      res.json({
        versionNumber: vn,
        duties: rows.map((d) => ({
          id: d.id,
          invigilatorId: d.invigilator_id,
          invigilatorName: d.invigilator_name,
          roomId: d.room_id,
          roomName: d.room_name,
          startsAt: d.starts_at,
          endsAt: d.ends_at,
          manual: d.manual === 1,
        })),
      });
    })
  );

  router.get(
    '/sessions/:sessionId/versions/:versionNumber/rooms/:roomId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR', 'INVIGILATOR'),
    asyncHandler((req, res) => {
      const vn = Number(req.params.versionNumber);
      if (req.user!.role === 'INVIGILATOR') {
        const assigned = db
          .prepare(
            `SELECT id FROM plan_version_duties WHERE session_id = ? AND version_number = ? AND room_id = ? AND invigilator_id = ?`
          )
          .get(req.params.sessionId, vn, req.params.roomId, req.user!.id);
        if (!assigned) throw new AppError('FORBIDDEN', 'You can only view rooms where you have an assigned duty.');
      }

      const room = db
        .prepare('SELECT * FROM plan_version_rooms WHERE session_id = ? AND version_number = ? AND room_id = ?')
        .get(req.params.sessionId, vn, req.params.roomId) as any;
      if (!room) throw new AppError('NOT_FOUND', 'Room plan not found in this published version.');

      const overrides = JSON.parse(room.seats_json) as Array<{ row: number; column: number; state: SeatState }>;
      const overrideMap = new Map(overrides.map((s) => [`${s.row}:${s.column}`, s.state]));
      const assigns = db
        .prepare('SELECT * FROM plan_version_assignments WHERE session_id = ? AND version_number = ? AND room_id = ?')
        .all(req.params.sessionId, vn, req.params.roomId) as any[];
      const assignMap = new Map(assigns.map((a) => [`${a.row_index}:${a.col_index}`, a]));

      const seats = [];
      for (let r = 0; r < room.rows_count; r++) {
        for (let c = 0; c < room.cols_count; c++) {
          const key = `${r}:${c}`;
          const occ = assignMap.get(key);
          seats.push({
            row: r,
            column: c,
            state: overrideMap.get(key) ?? ('USABLE' as SeatState),
            occupant: occ
              ? {
                  candidateId: occ.candidate_id,
                  fullName: occ.candidate_name,
                  subjectCode: occ.subject_code,
                  group: occ.group_code ?? null,
                }
              : null,
          });
        }
      }

      const duties = db
        .prepare('SELECT * FROM plan_version_duties WHERE session_id = ? AND version_number = ? AND room_id = ?')
        .all(req.params.sessionId, vn, req.params.roomId) as any[];

      const result: RoomPlan = {
        versionNumber: vn,
        roomId: room.room_id,
        roomName: room.room_name,
        building: room.building,
        rows: room.rows_count,
        columns: room.cols_count,
        seats,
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
      };
      res.json(result);
    })
  );

  // Draft version lifecycle
  router.post(
    '/sessions/:sessionId/drafts',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const s = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(req.params.sessionId) as any;
      if (!s) throw new AppError('NOT_FOUND', 'Exam session not found.');
      if (s.active_version_number === null) {
        throw new AppError('VALIDATION_FAILED', 'Session is not yet published. Edit working data directly.');
      }
      if (s.draft_version_number !== null) {
        throw new AppError('DRAFT_EXISTS', `Draft v${s.draft_version_number} is already open.`);
      }
      const draftNumber = s.active_version_number + 1;
      const now = nowIsoUtc();
      db.transaction(() => {
        db.prepare(
          `INSERT INTO session_drafts (session_id, draft_number, based_on_version_number, created_by_id, created_by_name, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(s.id, draftNumber, s.active_version_number, req.user!.id, req.user!.fullName, now);
        db.prepare(`UPDATE exam_sessions SET draft_version_number = ?, updated_at = ? WHERE id = ?`).run(draftNumber, now, s.id);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'draft.open',
          entityType: 'session_draft',
          entityId: `${s.id}:d${draftNumber}`,
          sessionId: s.id,
          requestId: String(res.locals.requestId ?? ''),
        });
      })();

      res.status(201).json({
        sessionId: s.id,
        draftNumber,
        basedOnVersionNumber: s.active_version_number,
        createdAt: now,
        createdBy: { id: req.user!.id, fullName: req.user!.fullName },
      });
    })
  );

  router.get(
    '/sessions/:sessionId/drafts',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const row = db.prepare('SELECT * FROM session_drafts WHERE session_id = ?').get(req.params.sessionId) as any;
      if (!row) {
        res.json(null);
        return;
      }
      res.json({
        sessionId: row.session_id,
        draftNumber: row.draft_number,
        basedOnVersionNumber: row.based_on_version_number,
        createdAt: row.created_at,
        createdBy: { id: row.created_by_id, fullName: row.created_by_name },
      });
    })
  );

  router.delete(
    '/sessions/:sessionId/drafts',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const row = db.prepare('SELECT * FROM session_drafts WHERE session_id = ?').get(req.params.sessionId) as any;
      if (!row) throw new AppError('NO_DRAFT', 'No open draft exists for this session.');
      db.transaction(() => {
        db.prepare('DELETE FROM session_drafts WHERE session_id = ?').run(row.session_id);
        db.prepare('UPDATE exam_sessions SET draft_version_number = NULL, updated_at = ? WHERE id = ?').run(
          nowIsoUtc(),
          row.session_id
        );
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'draft.discard',
          entityType: 'session_draft',
          entityId: row.session_id,
          sessionId: row.session_id,
          requestId: String(res.locals.requestId ?? ''),
        });
      })();
      res.status(204).end();
    })
  );

  return router;
}
