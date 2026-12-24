import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { Router } from 'express';
import {
  allocate,
  validateAllocation,
  type AllocationSnapshot,
  type SnapshotSeparationRule,
} from '@seatforge/allocation-engine';
import type { AllocationConfig, AllocationRun, ConfigIssue, SeparationRule, SoftWeights } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import { DEFAULT_INSTITUTION_ID, DEFAULT_POLICY } from '../db/seed';
import type { createAuthMiddleware } from '../middleware/auth';
import { writeAudit } from '../platform/audit';
import { AppError, asyncHandler, nowIsoUtc, param, parsePage } from '../platform/errors';
import { checkIdempotencyReplay, storeIdempotencyResponse } from '../platform/idempotency';
import { sanitizeText } from '../platform/security';
import { assertSessionMutable } from './sessions';

export function buildAllocationSnapshot(db: Db, sessionId: string): {
  snapshot: AllocationSnapshot;
  candidateNameMap: Map<string, string>;
  configVersion: number;
  inputRevision: number;
} {
  const s = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(sessionId) as any;
  if (!s) throw new AppError('NOT_FOUND', 'Exam session not found.');

  const settingsRow = db
    .prepare('SELECT policy_json FROM institution_settings WHERE institution_id = ?')
    .get(DEFAULT_INSTITUTION_ID) as { policy_json: string } | undefined;
  const policy = settingsRow ? JSON.parse(settingsRow.policy_json) : DEFAULT_POLICY;

  const cfgRow = db.prepare('SELECT * FROM allocation_configs WHERE session_id = ?').get(sessionId) as any;
  if (!cfgRow) throw new AppError('CONFIG_INVALID', 'Allocation configuration is missing for this session.');

  const subjectRoomsRaw = JSON.parse(cfgRow.subject_rooms_json) as Array<{ subjectId: string; roomIds: string[] }>;
  const rulesRaw = JSON.parse(cfgRow.rules_json) as SeparationRule[];
  const weightsRaw = JSON.parse(cfgRow.weights_json) as SoftWeights;

  const subjects = db.prepare('SELECT id, code, duration_minutes FROM subjects WHERE session_id = ? ORDER BY code ASC').all(sessionId) as Array<{
    id: string;
    code: string;
    duration_minutes: number;
  }>;
  const subjectCodeById = new Map(subjects.map((sub) => [sub.id, sub.code]));

  const candRows = db
    .prepare(
      `SELECT c.candidate_id, c.full_name, sub.code as subject_code, c.group_code, c.accessibility_needs
       FROM candidates c JOIN subjects sub ON sub.id = c.subject_id
       WHERE c.session_id = ? ORDER BY c.candidate_id ASC`
    )
    .all(sessionId) as Array<{
    candidate_id: string;
    full_name: string;
    subject_code: string;
    group_code: string | null;
    accessibility_needs: number;
  }>;

  const candidateNameMap = new Map<string, string>();
  for (const c of candRows) candidateNameMap.set(c.candidate_id, c.full_name);

  const referencedRoomIds = new Set<string>();
  const subjectRooms = subjectRoomsRaw
    .map((sr) => {
      const code = subjectCodeById.get(sr.subjectId);
      if (!code) return null;
      for (const rid of sr.roomIds) referencedRoomIds.add(rid);
      return { subjectCode: code, roomIds: [...sr.roomIds] };
    })
    .filter((x): x is { subjectCode: string; roomIds: string[] } => x !== null);

  const roomRows = db.prepare('SELECT * FROM rooms ORDER BY id ASC').all() as any[];
  const rooms = roomRows
    .filter((r) => referencedRoomIds.has(r.id))
    .map((r) => {
      const overrides = db
        .prepare('SELECT row_index, col_index, state FROM seat_overrides WHERE room_id = ? ORDER BY row_index, col_index')
        .all(r.id) as Array<{ row_index: number; col_index: number; state: 'BLOCKED' | 'RESERVED' | 'ACCESSIBLE' }>;
      return {
        id: r.id,
        name: r.name,
        rows: r.rows_count,
        columns: r.cols_count,
        seats: overrides.map((o) => ({ row: o.row_index, column: o.col_index, state: o.state })),
      };
    });

  const rules: SnapshotSeparationRule[] = rulesRaw.map((r, idx) => ({
    id: r.id || `rule-${idx + 1}`,
    type: r.type,
    severity: r.severity,
    radius: Math.max(1, Math.min(5, Math.trunc(r.radius || 1))),
    candidateIdA: r.candidateIdA ?? null,
    candidateIdB: r.candidateIdB ?? null,
  }));

  const snapshot: AllocationSnapshot = {
    schemaVersion: 1,
    session: { id: s.id, startsAt: s.starts_at, endsAt: s.ends_at },
    policy: {
      separationRadius: policy.separationRadius ?? 1,
      seatsPerInvigilator: policy.seatsPerInvigilator ?? 30,
      maxDutiesPerDay: policy.maxDutiesPerDay ?? 2,
      minDutyGapMinutes: policy.minDutyGapMinutes ?? 30,
      occupancyBalanceTolerancePct: policy.occupancyBalanceTolerancePct ?? 15,
    },
    subjects: subjects.map((sub) => ({ code: sub.code, durationMinutes: sub.duration_minutes })),
    candidates: candRows.map((c) => ({
      candidateId: c.candidate_id,
      subjectCode: c.subject_code,
      group: c.group_code ?? null,
      accessibilityNeeds: c.accessibility_needs === 1,
    })),
    rooms,
    config: {
      subjectRooms,
      rules,
      weights: weightsRaw,
    },
  };

  return {
    snapshot,
    candidateNameMap,
    configVersion: cfgRow.version,
    inputRevision: s.allocation_input_revision,
  };
}

function mapRun(db: Db, r: any): AllocationRun {
  const s = db.prepare('SELECT allocation_input_revision FROM exam_sessions WHERE id = ?').get(r.session_id) as
    | { allocation_input_revision: number }
    | undefined;
  const val = r.validation_json ? JSON.parse(r.validation_json) : null;
  return {
    id: r.id,
    sessionId: r.session_id,
    status: r.status,
    stale: s ? r.input_revision !== s.allocation_input_revision : true,
    configVersion: r.config_version,
    snapshotHash: r.snapshot_hash ?? null,
    engineVersion: r.engine_version ?? null,
    outputHash: r.output_hash ?? null,
    validation: val ? val.summary : null,
    scores: r.scores_json ? JSON.parse(r.scores_json) : null,
    assignedCount: r.assigned_count,
    unassignedCount: r.unassigned_count,
    warningCount: r.warning_count,
    infeasibility: r.infeasibility_json ? JSON.parse(r.infeasibility_json) : null,
    failure: r.failure_json ? JSON.parse(r.failure_json) : null,
    requestedBy: r.requested_by,
    queuedAt: r.queued_at,
    startedAt: r.started_at ?? null,
    finishedAt: r.finished_at ?? null,
    durationMs: r.duration_ms ?? null,
  };
}

function validateConfigData(db: Db, sessionId: string, body: any): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  const subjects = db.prepare('SELECT id, code FROM subjects WHERE session_id = ?').all(sessionId) as Array<{ id: string; code: string }>;
  const subjMap = new Map(subjects.map((s) => [s.id, s.code]));
  const roomIdsAll = new Set((db.prepare('SELECT id FROM rooms').all() as Array<{ id: string }>).map((r) => r.id));

  const subjectRooms = Array.isArray(body?.subjectRooms) ? body.subjectRooms : [];
  const mappedSubj = new Set<string>();
  for (const sr of subjectRooms) {
    if (!subjMap.has(sr.subjectId)) {
      issues.push({ code: 'CONFIG_UNKNOWN_SUBJECT', message: `Unknown subject ${sr.subjectId}`, subjectId: sr.subjectId });
      continue;
    }
    mappedSubj.add(sr.subjectId);
    const rooms = Array.isArray(sr.roomIds) ? sr.roomIds : [];
    for (const rid of rooms) {
      if (!roomIdsAll.has(rid)) {
        issues.push({ code: 'CONFIG_UNKNOWN_ROOM', message: `Unknown room ${rid}`, roomId: rid });
      }
    }
    if (rooms.length === 0) {
      issues.push({ code: 'CONFIG_NO_ELIGIBLE_ROOM', message: `Subject ${subjMap.get(sr.subjectId)} has no eligible room selected.`, subjectId: sr.subjectId });
    }
  }

  for (const sub of subjects) {
    const cnt = (db.prepare('SELECT COUNT(*) as c FROM candidates WHERE session_id = ? AND subject_id = ?').get(sessionId, sub.id) as { c: number }).c;
    if (cnt > 0 && !mappedSubj.has(sub.id)) {
      issues.push({ code: 'CONFIG_NO_ELIGIBLE_ROOM', message: `Subject ${sub.code} has ${cnt} candidate(s) but no eligible room mapped.`, subjectId: sub.id });
    }
  }

  const rules = Array.isArray(body?.rules) ? body.rules : [];
  for (const rule of rules) {
    const r = Number(rule.radius ?? 1);
    if (r < 1 || r > 5) {
      issues.push({ code: 'CONFIG_RADIUS_OUT_OF_RANGE', message: 'Separation radius must be between 1 and 5.', ruleId: rule.id });
    }
  }

  return issues;
}

export function createAllocationRouter(db: Db, auth: ReturnType<typeof createAuthMiddleware>) {
  const router = Router();

  router.get(
    '/sessions/:sessionId/allocation-config',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const row = db.prepare('SELECT * FROM allocation_configs WHERE session_id = ?').get(req.params.sessionId) as any;
      if (!row) throw new AppError('NOT_FOUND', 'Allocation config not found.');
      const cfg: AllocationConfig = {
        sessionId: row.session_id,
        subjectRooms: JSON.parse(row.subject_rooms_json),
        rules: JSON.parse(row.rules_json),
        weights: JSON.parse(row.weights_json),
        version: row.version,
        updatedAt: row.updated_at,
      };
      res.json(cfg);
    })
  );

  router.put(
    '/sessions/:sessionId/allocation-config',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const s = assertSessionMutable(db, param(req.params.sessionId));
      const issues = validateConfigData(db, s.id, req.body);
      if (issues.some((i) => i.code === 'CONFIG_RADIUS_OUT_OF_RANGE' || i.code === 'CONFIG_UNKNOWN_ROOM')) {
        throw new AppError('CONFIG_INVALID', issues[0]!.message, issues.map((i) => ({ code: i.code, message: i.message })));
      }

      const subjectRooms = Array.isArray(req.body?.subjectRooms) ? req.body.subjectRooms : [];
      const rules = (Array.isArray(req.body?.rules) ? req.body.rules : []).map((r: any, idx: number) => ({
        id: r.id || `rule-${idx + 1}`,
        type: r.type,
        severity: r.severity === 'HARD' ? 'HARD' : 'SOFT',
        radius: Math.max(1, Math.min(5, Math.trunc(Number(r.radius ?? 1)))),
        candidateIdA: r.candidateIdA || null,
        candidateIdB: r.candidateIdB || null,
      }));
      const w = req.body?.weights ?? {};
      const weights: SoftWeights = {
        spreadGroup: Math.max(0, Math.min(100, Math.trunc(Number(w.spreadGroup ?? 70)))),
        spreadSubject: Math.max(0, Math.min(100, Math.trunc(Number(w.spreadSubject ?? 45)))),
        balanceOccupancy: Math.max(0, Math.min(100, Math.trunc(Number(w.balanceOccupancy ?? 60)))),
        minimiseUnusedCapacity: Math.max(0, Math.min(100, Math.trunc(Number(w.minimiseUnusedCapacity ?? 25)))),
        accessiblePreference: Math.max(0, Math.min(100, Math.trunc(Number(w.accessiblePreference ?? 90)))),
        invigilatorBalance: Math.max(0, Math.min(100, Math.trunc(Number(w.invigilatorBalance ?? 60)))),
      };

      const now = nowIsoUtc();
      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE allocation_configs SET subject_rooms_json = ?, rules_json = ?, weights_json = ?, version = version + 1, updated_at = ?
           WHERE session_id = ?`
        ).run(JSON.stringify(subjectRooms), JSON.stringify(rules), JSON.stringify(weights), now, s.id);
        db.prepare(`UPDATE exam_sessions SET allocation_input_revision = allocation_input_revision + 1, updated_at = ? WHERE id = ?`).run(
          now,
          s.id
        );
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'allocation_config.update',
          entityType: 'allocation_config',
          entityId: s.id,
          sessionId: s.id,
          requestId: String(res.locals.requestId ?? ''),
        });
      });
      tx();

      const updated = db.prepare('SELECT * FROM allocation_configs WHERE session_id = ?').get(s.id) as any;
      res.json({
        sessionId: updated.session_id,
        subjectRooms: JSON.parse(updated.subject_rooms_json),
        rules: JSON.parse(updated.rules_json),
        weights: JSON.parse(updated.weights_json),
        version: updated.version,
        updatedAt: updated.updated_at,
      });
    })
  );

  router.post(
    '/sessions/:sessionId/allocation-config/validation',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const issues = validateConfigData(db, param(req.params.sessionId), req.body);
      res.json({ valid: issues.length === 0, issues });
    })
  );

  router.post(
    '/sessions/:sessionId/allocation-runs',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const replay = checkIdempotencyReplay(db, req, res, req.user!.id);
      if (replay.replayed) return;

      const s = assertSessionMutable(db, param(req.params.sessionId));
      const { snapshot, candidateNameMap, configVersion, inputRevision } = buildAllocationSnapshot(db, s.id);

      const startedAt = nowIsoUtc();
      const t0 = performance.now();
      const output = allocate(snapshot);
      const valReport = validateAllocation(snapshot, output);
      const durationMs = Math.max(1, Math.round(performance.now() - t0));
      const finishedAt = nowIsoUtc();
      const runId = randomUUID();

      const validationPayload = {
        summary: {
          result: valReport.result,
          validatorVersion: valReport.validatorVersion,
          checkedAt: finishedAt,
          violationCount: valReport.violations.length,
        },
        violations: valReport.violations,
        truncated: valReport.truncated,
      };

      const unassignedCount = output.status === 'SUCCEEDED' ? snapshot.candidates.length - output.assignments.length : snapshot.candidates.length;

      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO allocation_runs (
             id, session_id, status, config_version, input_revision, snapshot_json, snapshot_hash,
             engine_version, output_hash, validation_json, scores_json, assigned_count, unassigned_count,
             warning_count, infeasibility_json, failure_json, requested_by, queued_at, started_at, finished_at, duration_ms
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)`
        ).run(
          runId,
          s.id,
          output.status,
          configVersion,
          inputRevision,
          JSON.stringify(snapshot),
          output.snapshotHash,
          output.engineVersion,
          output.outputHash,
          JSON.stringify(validationPayload),
          output.scores ? JSON.stringify(output.scores) : null,
          output.assignments.length,
          unassignedCount,
          output.warnings.length,
          output.infeasibility ? JSON.stringify(output.infeasibility) : null,
          req.user!.fullName,
          startedAt,
          startedAt,
          finishedAt,
          durationMs
        );

        const insAssign = db.prepare(
          `INSERT INTO allocation_assignments (
             run_id, candidate_id, candidate_name, subject_code, room_id, room_name, row_index, col_index, accessible_seat
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const a of output.assignments) {
          insAssign.run(
            runId,
            a.candidateId,
            candidateNameMap.get(a.candidateId) ?? a.candidateId,
            a.subjectCode,
            a.roomId,
            a.roomName,
            a.row,
            a.column,
            a.accessibleSeat ? 1 : 0
          );
        }

        const insWarn = db.prepare(
          `INSERT INTO allocation_warnings (run_id, type, severity, message, candidate_ids_json, room_id)
           VALUES (?, ?, ?, ?, ?, ?)`
        );
        for (const w of output.warnings) {
          insWarn.run(runId, w.type, w.severity, w.message, JSON.stringify(w.candidateIds), w.roomId);
        }

        if (output.status === 'SUCCEEDED' && valReport.result === 'PASS') {
          db.prepare(
            `UPDATE exam_sessions SET status = CASE WHEN active_version_number IS NULL THEN 'ALLOCATED' ELSE status END,
             roster_input_revision = roster_input_revision + 1, updated_at = ? WHERE id = ?`
          ).run(finishedAt, s.id);
        }

        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'allocation_run.execute',
          entityType: 'allocation_run',
          entityId: runId,
          sessionId: s.id,
          requestId: String(res.locals.requestId ?? ''),
          after: {
            status: output.status,
            validator: valReport.result,
            assignedCount: output.assignments.length,
            durationMs,
            snapshotHash: output.snapshotHash,
          },
        });
      });
      tx();

      const body = mapRun(db, db.prepare('SELECT * FROM allocation_runs WHERE id = ?').get(runId));
      storeIdempotencyResponse(db, req, req.user!.id, replay.key, replay.requestHash, 201, body);
      res.status(201).json(body);
    })
  );

  router.get(
    '/sessions/:sessionId/allocation-runs',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>);
      const total = (db.prepare('SELECT COUNT(*) as c FROM allocation_runs WHERE session_id = ?').get(req.params.sessionId) as { c: number }).c;
      const rows = db
        .prepare('SELECT * FROM allocation_runs WHERE session_id = ? ORDER BY queued_at DESC LIMIT ? OFFSET ?')
        .all(req.params.sessionId, pageSize, offset);
      res.json({ items: rows.map((r) => mapRun(db, r)), page, pageSize, total });
    })
  );

  router.get(
    '/sessions/:sessionId/allocation-runs/:runId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const row = db
        .prepare('SELECT * FROM allocation_runs WHERE id = ? AND session_id = ?')
        .get(req.params.runId, req.params.sessionId);
      if (!row) throw new AppError('NOT_FOUND', 'Allocation run not found.');
      res.json(mapRun(db, row));
    })
  );

  router.get(
    '/sessions/:sessionId/allocation-runs/:runId/assignments',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>, 500);
      const roomId = sanitizeText(req.query.roomId, 64);
      const search = sanitizeText(req.query.search, 100).toLowerCase();
      const where: string[] = ['run_id = ?'];
      const params: unknown[] = [req.params.runId];
      if (roomId) {
        where.push('room_id = ?');
        params.push(roomId);
      }
      if (search) {
        where.push('(LOWER(candidate_id) LIKE ? OR LOWER(candidate_name) LIKE ? OR LOWER(subject_code) LIKE ?)');
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }
      const whereSql = where.join(' AND ');
      const total = (db.prepare(`SELECT COUNT(*) as c FROM allocation_assignments WHERE ${whereSql}`).get(...params) as { c: number }).c;
      const rows = db
        .prepare(`SELECT * FROM allocation_assignments WHERE ${whereSql} ORDER BY candidate_id ASC LIMIT ? OFFSET ?`)
        .all(...params, pageSize, offset) as any[];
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
    '/sessions/:sessionId/allocation-runs/:runId/warnings',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>);
      const total = (db.prepare('SELECT COUNT(*) as c FROM allocation_warnings WHERE run_id = ?').get(req.params.runId) as { c: number }).c;
      const rows = db
        .prepare('SELECT * FROM allocation_warnings WHERE run_id = ? ORDER BY id ASC LIMIT ? OFFSET ?')
        .all(req.params.runId, pageSize, offset) as any[];
      res.json({
        items: rows.map((w) => ({
          type: w.type,
          severity: w.severity,
          message: w.message,
          candidateIds: JSON.parse(w.candidate_ids_json),
          roomId: w.room_id ?? null,
        })),
        page,
        pageSize,
        total,
      });
    })
  );

  router.get(
    '/sessions/:sessionId/allocation-runs/:runId/validation',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const row = db
        .prepare('SELECT validation_json FROM allocation_runs WHERE id = ? AND session_id = ?')
        .get(req.params.runId, req.params.sessionId) as { validation_json: string } | undefined;
      if (!row || !row.validation_json) throw new AppError('NOT_FOUND', 'Validation report not found.');
      res.json(JSON.parse(row.validation_json));
    })
  );

  return router;
}
