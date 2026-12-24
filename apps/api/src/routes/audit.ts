import { Router } from 'express';
import type { AuditEntry } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import type { createAuthMiddleware } from '../middleware/auth';
import { toCsv } from '../platform/csv';
import { asyncHandler, parsePage } from '../platform/errors';
import { sanitizeText } from '../platform/security';

function mapAudit(r: any): AuditEntry {
  return {
    id: r.id,
    occurredAt: r.occurred_at,
    actorId: r.actor_id ?? null,
    actorName: r.actor_name ?? null,
    actorRole: r.actor_role ?? null,
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id ?? null,
    sessionId: r.session_id ?? null,
    requestId: r.request_id,
    outcome: r.outcome,
    before: r.before_json ? JSON.parse(r.before_json) : null,
    after: r.after_json ? JSON.parse(r.after_json) : null,
  };
}

export function createAuditRouter(db: Db, auth: ReturnType<typeof createAuthMiddleware>) {
  const router = Router();

  const buildFilter = (query: Record<string, unknown>) => {
    const action = sanitizeText(query.action, 80);
    const outcome = sanitizeText(query.outcome, 20);
    const search = sanitizeText(query.search, 100).toLowerCase();
    const where: string[] = ['1=1'];
    const params: unknown[] = [];
    if (action) {
      where.push('action = ?');
      params.push(action);
    }
    if (outcome) {
      where.push('outcome = ?');
      params.push(outcome);
    }
    if (search) {
      where.push('(LOWER(COALESCE(actor_name, \'\')) LIKE ? OR LOWER(action) LIKE ? OR LOWER(COALESCE(entity_id, \'\')) LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    return { whereSql: where.join(' AND '), params };
  };

  router.get(
    '/audit-entries',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'VIEWER_AUDITOR'),
    asyncHandler((req, res) => {
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>);
      const { whereSql, params } = buildFilter(req.query as Record<string, unknown>);
      const total = (db.prepare(`SELECT COUNT(*) as c FROM audit_entries WHERE ${whereSql}`).get(...params) as { c: number }).c;
      const rows = db
        .prepare(`SELECT * FROM audit_entries WHERE ${whereSql} ORDER BY occurred_at DESC, rowid DESC LIMIT ? OFFSET ?`)
        .all(...params, pageSize, offset);
      res.json({ items: rows.map(mapAudit), page, pageSize, total });
    })
  );

  router.get(
    '/audit-entries/export',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'VIEWER_AUDITOR'),
    asyncHandler((req, res) => {
      const { whereSql, params } = buildFilter(req.query as Record<string, unknown>);
      const rows = db
        .prepare(`SELECT * FROM audit_entries WHERE ${whereSql} ORDER BY occurred_at DESC, rowid DESC LIMIT 5000`)
        .all(...params) as any[];
      const csv = toCsv(
        ['Timestamp', 'Actor', 'Role', 'Action', 'Outcome', 'Entity Type', 'Entity ID', 'Session ID', 'Request ID'],
        rows.map((r) => [
          r.occurred_at,
          r.actor_name ?? 'System',
          r.actor_role ?? '',
          r.action,
          r.outcome,
          r.entity_type,
          r.entity_id ?? '',
          r.session_id ?? '',
          r.request_id,
        ])
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="seatforge-audit-log.csv"');
      res.send(csv);
    })
  );

  return router;
}
