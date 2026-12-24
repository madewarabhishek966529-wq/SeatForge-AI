import { randomUUID } from 'node:crypto';
import type { AuditOutcome, Role } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import { DEFAULT_INSTITUTION_ID } from '../db/seed';
import { nowIsoUtc } from './errors';

export interface AuditInput {
  actorId?: string | null;
  actorName?: string | null;
  actorRole?: Role | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  sessionId?: string | null;
  requestId: string;
  outcome?: AuditOutcome;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

export function writeAudit(db: Db, input: AuditInput): void {
  db.prepare(
    `INSERT INTO audit_entries (
       id, institution_id, occurred_at, actor_id, actor_name, actor_role,
       action, entity_type, entity_id, session_id, request_id, outcome,
       before_json, after_json
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    randomUUID(),
    DEFAULT_INSTITUTION_ID,
    nowIsoUtc(),
    input.actorId ?? null,
    input.actorName ?? null,
    input.actorRole ?? null,
    input.action,
    input.entityType,
    input.entityId ?? null,
    input.sessionId ?? null,
    input.requestId,
    input.outcome ?? 'SUCCESS',
    input.before ? JSON.stringify(input.before) : null,
    input.after ? JSON.stringify(input.after) : null
  );
}
