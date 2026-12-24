import { Router } from 'express';
import type { MyDuty, SessionPipeline, StepState } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import type { createAuthMiddleware } from '../middleware/auth';
import { asyncHandler } from '../platform/errors';

export function buildPipelineForSession(db: Db, sessionId: string): SessionPipeline | null {
  const s = db
    .prepare(
      `SELECT id, name, exam_date, status, active_version_number, draft_version_number,
              allocation_input_revision, roster_input_revision
       FROM exam_sessions WHERE id = ?`
    )
    .get(sessionId) as
    | {
        id: string;
        name: string;
        exam_date: string;
        status: SessionPipeline['status'];
        active_version_number: number | null;
        draft_version_number: number | null;
        allocation_input_revision: number;
        roster_input_revision: number;
      }
    | undefined;
  if (!s) return null;

  const candCount = (db.prepare('SELECT COUNT(*) as c FROM candidates WHERE session_id = ?').get(sessionId) as { c: number }).c;
  const roomCount = (db.prepare('SELECT COUNT(*) as c FROM rooms').get() as { c: number }).c;

  const lastAlloc = db
    .prepare(
      `SELECT id, status, input_revision FROM allocation_runs
       WHERE session_id = ? ORDER BY queued_at DESC LIMIT 1`
    )
    .get(sessionId) as { id: string; status: string; input_revision: number } | undefined;

  let allocState: StepState = 'NOT_STARTED';
  if (lastAlloc) {
    if (lastAlloc.status === 'INFEASIBLE') allocState = 'INFEASIBLE';
    else if (lastAlloc.status === 'FAILED') allocState = 'FAILED';
    else if (lastAlloc.status === 'SUCCEEDED') {
      allocState = lastAlloc.input_revision !== s.allocation_input_revision ? 'STALE' : 'READY';
    } else allocState = 'IN_PROGRESS';
  }

  const lastRoster = db
    .prepare(
      `SELECT id, status, input_revision FROM roster_runs
       WHERE session_id = ? ORDER BY queued_at DESC LIMIT 1`
    )
    .get(sessionId) as { id: string; status: string; input_revision: number } | undefined;

  let rosterState: StepState = 'NOT_STARTED';
  if (lastRoster) {
    if (lastRoster.status === 'INFEASIBLE') rosterState = 'INFEASIBLE';
    else if (lastRoster.status === 'FAILED') rosterState = 'FAILED';
    else if (lastRoster.status === 'SUCCEEDED') {
      rosterState = lastRoster.input_revision !== s.roster_input_revision ? 'STALE' : 'READY';
    } else rosterState = 'IN_PROGRESS';
  }

  const publish =
    s.draft_version_number !== null
      ? 'DRAFT_OPEN'
      : s.active_version_number !== null
      ? 'PUBLISHED'
      : 'NOT_PUBLISHED';

  return {
    sessionId: s.id,
    name: s.name,
    examDate: s.exam_date,
    status: s.status,
    candidateCount: candCount,
    roomsReady: roomCount,
    allocation: { state: allocState, runId: lastAlloc?.id ?? null },
    roster: { state: rosterState, runId: lastRoster?.id ?? null },
    publish,
    activeVersionNumber: s.active_version_number,
  };
}

export function createDashboardRouter(db: Db, auth: ReturnType<typeof createAuthMiddleware>) {
  const router = Router();

  router.get(
    '/dashboard',
    auth.authenticate,
    asyncHandler((req, res) => {
      const role = req.user!.role;

      if (role === 'INVIGILATOR') {
        const duties = getMyDuties(db, req.user!.id);
        res.json({ sessions: [], myDuties: duties });
        return;
      }

      const rows =
        role === 'VIEWER_AUDITOR'
          ? (db
              .prepare(
                `SELECT id FROM exam_sessions WHERE active_version_number IS NOT NULL ORDER BY exam_date ASC LIMIT 25`
              )
              .all() as Array<{ id: string }>)
          : (db
              .prepare(`SELECT id FROM exam_sessions WHERE status != 'ARCHIVED' ORDER BY exam_date ASC LIMIT 25`)
              .all() as Array<{ id: string }>);

      const sessions = rows
        .map((r) => buildPipelineForSession(db, r.id))
        .filter((p): p is SessionPipeline => p !== null);

      const summary = {
        totalSessions: (db.prepare(`SELECT COUNT(*) as c FROM exam_sessions WHERE status != 'ARCHIVED'`).get() as { c: number }).c,
        totalCandidates: (db.prepare(`SELECT COUNT(*) as c FROM candidates`).get() as { c: number }).c,
        totalRooms: (db.prepare(`SELECT COUNT(*) as c FROM rooms`).get() as { c: number }).c,
        totalUsers:
          role === 'ADMINISTRATOR'
            ? (db.prepare(`SELECT COUNT(*) as c FROM users WHERE status = 'ACTIVE'`).get() as { c: number }).c
            : 0,
        publishedVersions: (db.prepare(`SELECT COUNT(*) as c FROM plan_versions WHERE status = 'ACTIVE'`).get() as { c: number }).c,
      };

      res.json({ sessions, myDuties: [], summary });
    })
  );

  router.get(
    '/me/duties',
    auth.authenticate,
    auth.requireRoles('INVIGILATOR'),
    asyncHandler((req, res) => {
      res.json({ items: getMyDuties(db, req.user!.id) });
    })
  );

  return router;
}

export function getMyDuties(db: Db, userId: string): MyDuty[] {
  const rows = db
    .prepare(
      `SELECT d.session_id, es.name as session_name, d.version_number,
              d.room_id, d.room_name, d.building, d.starts_at, d.ends_at,
              (SELECT COUNT(*) FROM plan_version_assignments pva
               WHERE pva.session_id = d.session_id
                 AND pva.version_number = d.version_number
                 AND pva.room_id = d.room_id) as candidate_count
       FROM plan_version_duties d
       JOIN plan_versions pv
         ON pv.session_id = d.session_id AND pv.version_number = d.version_number AND pv.status = 'ACTIVE'
       JOIN exam_sessions es ON es.id = d.session_id
       WHERE d.invigilator_id = ?
       ORDER BY d.starts_at ASC, d.room_name ASC`
    )
    .all(userId) as Array<{
    session_id: string;
    session_name: string;
    version_number: number;
    room_id: string;
    room_name: string;
    building: string;
    starts_at: string;
    ends_at: string;
    candidate_count: number;
  }>;

  return rows.map((r) => ({
    sessionId: r.session_id,
    sessionName: r.session_name,
    versionNumber: r.version_number,
    roomId: r.room_id,
    roomName: r.room_name,
    building: r.building,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    candidateCount: r.candidate_count,
  }));
}
