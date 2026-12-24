import type { Request, Response } from 'express';
import { HEADERS } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import { AppError, nowIsoUtc } from './errors';
import { sha256 } from './security';

export function checkIdempotencyReplay(
  db: Db,
  req: Request,
  res: Response,
  userId: string
): { key: string | null; requestHash: string; replayed: boolean } {
  const key = req.header(HEADERS.IDEMPOTENCY_KEY)?.trim() || null;
  const requestHash = sha256(JSON.stringify(req.body ?? {}));
  if (!key) return { key: null, requestHash, replayed: false };

  const route = `${req.method} ${req.baseUrl}${req.route?.path ?? req.path}`;
  const now = nowIsoUtc();
  const row = db
    .prepare(
      `SELECT request_hash, status_code, response_json, expires_at
       FROM idempotency_keys
       WHERE idempotency_key = ? AND user_id = ? AND route = ?`
    )
    .get(key, userId, route) as
    | { request_hash: string; status_code: number; response_json: string; expires_at: string }
    | undefined;

  if (!row || row.expires_at < now) return { key, requestHash, replayed: false };
  if (row.request_hash !== requestHash) {
    throw new AppError(
      'IDEMPOTENCY_KEY_REUSED',
      'This Idempotency-Key was already used with a different request payload.'
    );
  }
  res.status(row.status_code).json(JSON.parse(row.response_json));
  return { key, requestHash, replayed: true };
}

export function storeIdempotencyResponse(
  db: Db,
  req: Request,
  userId: string,
  key: string | null,
  requestHash: string,
  statusCode: number,
  body: unknown
): void {
  if (!key) return;
  const route = `${req.method} ${req.baseUrl}${req.route?.path ?? req.path}`;
  const now = nowIsoUtc();
  const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  db.prepare(
    `INSERT OR REPLACE INTO idempotency_keys (idempotency_key, user_id, route, request_hash, status_code, response_json, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(key, userId, route, requestHash, statusCode, JSON.stringify(body), now, expiresAt);
}
