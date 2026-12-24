import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { Role as RoleEnum, type Role, type User } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import { DEFAULT_INSTITUTION_ID } from '../db/seed';
import type { createAuthMiddleware } from '../middleware/auth';
import { writeAudit } from '../platform/audit';
import { AppError, asyncHandler, nowIsoUtc, parsePage } from '../platform/errors';
import { hashPassword, isValidEmail, randomToken, sanitizeText } from '../platform/security';

const VALID_ROLES = new Set<string>(Object.values(RoleEnum));

function mapUser(r: any): User {
  return {
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    role: r.role as Role,
    status: r.status,
    mustChangePassword: r.must_change_password === 1,
    lockedUntil: r.locked_until ?? null,
    lastLoginAt: r.last_login_at ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    version: r.version,
  };
}

export function createUsersRouter(db: Db, auth: ReturnType<typeof createAuthMiddleware>) {
  const router = Router();

  router.get(
    '/users',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR'),
    asyncHandler((req, res) => {
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>);
      const search = sanitizeText(req.query.search, 100).toLowerCase();
      const role = sanitizeText(req.query.role, 32);

      const where: string[] = ['1=1'];
      const params: unknown[] = [];
      if (search) {
        where.push('(LOWER(full_name) LIKE ? OR LOWER(email) LIKE ?)');
        params.push(`%${search}%`, `%${search}%`);
      }
      if (role && VALID_ROLES.has(role)) {
        where.push('role = ?');
        params.push(role);
      }

      const whereSql = where.join(' AND ');
      const total = (db.prepare(`SELECT COUNT(*) as c FROM users WHERE ${whereSql}`).get(...params) as { c: number }).c;
      const rows = db
        .prepare(`SELECT * FROM users WHERE ${whereSql} ORDER BY full_name ASC, id ASC LIMIT ? OFFSET ?`)
        .all(...params, pageSize, offset);

      res.json({ items: rows.map(mapUser), page, pageSize, total });
    })
  );

  router.post(
    '/users',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR'),
    asyncHandler((req, res) => {
      const email = sanitizeText(req.body?.email, 254).toLowerCase();
      const fullName = sanitizeText(req.body?.fullName, 120);
      const role = sanitizeText(req.body?.role, 32) as Role;

      if (!isValidEmail(email) || !fullName || !VALID_ROLES.has(role)) {
        throw new AppError('VALIDATION_FAILED', 'Valid email, full name, and role are required.', [
          ...(!isValidEmail(email) ? [{ field: 'email', message: 'Enter a valid email address.' }] : []),
          ...(!fullName ? [{ field: 'fullName', message: 'Enter a full name.' }] : []),
          ...(!VALID_ROLES.has(role) ? [{ field: 'role', message: 'Select a valid role.' }] : []),
        ]);
      }

      const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (exists) {
        throw new AppError('USER_EMAIL_EXISTS', 'A user with this email already exists.');
      }

      const id = randomUUID();
      const tempPassword = `Sf-${randomToken(6)}!`;
      const now = nowIsoUtc();

      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO users (id, institution_id, email, password_hash, full_name, role, status, must_change_password, version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', 1, 1, ?, ?)`
        ).run(id, DEFAULT_INSTITUTION_ID, email, hashPassword(tempPassword), fullName, role, now, now);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'user.create',
          entityType: 'user',
          entityId: id,
          requestId: String(res.locals.requestId ?? ''),
          after: { email, fullName, role },
        });
      });
      tx();

      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
      res.status(201).json({ user: mapUser(row), temporaryPassword: tempPassword });
    })
  );

  router.get(
    '/users/:userId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR'),
    asyncHandler((req, res) => {
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.userId);
      if (!row) throw new AppError('NOT_FOUND', 'User not found.');
      res.json(mapUser(row));
    })
  );

  router.patch(
    '/users/:userId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR'),
    asyncHandler((req, res) => {
      const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.userId) as any;
      if (!existing) throw new AppError('NOT_FOUND', 'User not found.');

      const fullName = req.body?.fullName !== undefined ? sanitizeText(req.body.fullName, 120) : existing.full_name;
      const role = req.body?.role !== undefined ? (sanitizeText(req.body.role, 32) as Role) : existing.role;
      if (!fullName || !VALID_ROLES.has(role)) {
        throw new AppError('VALIDATION_FAILED', 'Invalid name or role.');
      }

      if (existing.role === 'ADMINISTRATOR' && role !== 'ADMINISTRATOR') {
        const activeAdmins = (
          db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'ADMINISTRATOR' AND status = 'ACTIVE'`).get() as { c: number }
        ).c;
        if (activeAdmins <= 1) {
          throw new AppError('LAST_ADMIN', 'Cannot demote the last active Administrator.');
        }
      }

      const now = nowIsoUtc();
      const tx = db.transaction(() => {
        db.prepare('UPDATE users SET full_name = ?, role = ?, version = version + 1, updated_at = ? WHERE id = ?').run(
          fullName,
          role,
          now,
          existing.id
        );
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'user.update',
          entityType: 'user',
          entityId: existing.id,
          requestId: String(res.locals.requestId ?? ''),
          before: { fullName: existing.full_name, role: existing.role },
          after: { fullName, role },
        });
      });
      tx();
      res.json(mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id)));
    })
  );

  router.post(
    '/users/:userId/deactivate',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR'),
    asyncHandler((req, res) => {
      const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.userId) as any;
      if (!existing) throw new AppError('NOT_FOUND', 'User not found.');
      if (existing.role === 'ADMINISTRATOR' && existing.status === 'ACTIVE') {
        const activeAdmins = (
          db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'ADMINISTRATOR' AND status = 'ACTIVE'`).get() as { c: number }
        ).c;
        if (activeAdmins <= 1) {
          throw new AppError('LAST_ADMIN', 'Cannot deactivate the last active Administrator.');
        }
      }

      const tx = db.transaction(() => {
        db.prepare(`UPDATE users SET status = 'DEACTIVATED', version = version + 1, updated_at = ? WHERE id = ?`).run(
          nowIsoUtc(),
          existing.id
        );
        // Immediate session revocation in same transaction
        db.prepare('DELETE FROM user_sessions WHERE user_id = ?').run(existing.id);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'user.deactivate',
          entityType: 'user',
          entityId: existing.id,
          requestId: String(res.locals.requestId ?? ''),
          before: { status: existing.status },
          after: { status: 'DEACTIVATED' },
        });
      });
      tx();
      res.json(mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id)));
    })
  );

  router.post(
    '/users/:userId/reactivate',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR'),
    asyncHandler((req, res) => {
      const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.userId) as any;
      if (!existing) throw new AppError('NOT_FOUND', 'User not found.');

      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE users SET status = 'ACTIVE', failed_attempts = 0, locked_until = NULL, version = version + 1, updated_at = ? WHERE id = ?`
        ).run(nowIsoUtc(), existing.id);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'user.reactivate',
          entityType: 'user',
          entityId: existing.id,
          requestId: String(res.locals.requestId ?? ''),
          before: { status: existing.status },
          after: { status: 'ACTIVE' },
        });
      });
      tx();
      res.json(mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id)));
    })
  );

  router.get(
    '/invigilators',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((_req, res) => {
      const rows = db
        .prepare(
          `SELECT id, full_name, email FROM users WHERE role = 'INVIGILATOR' AND status = 'ACTIVE' ORDER BY full_name ASC`
        )
        .all() as Array<{ id: string; full_name: string; email: string }>;
      res.json({ items: rows.map((r) => ({ id: r.id, fullName: r.full_name, email: r.email })) });
    })
  );

  router.get(
    '/settings/institution',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((_req, res) => {
      const row = db
        .prepare('SELECT * FROM institution_settings WHERE institution_id = ?')
        .get(DEFAULT_INSTITUTION_ID) as any;
      if (!row) throw new AppError('NOT_FOUND', 'Institution settings not initialized.');
      res.json({
        institutionName: row.institution_name,
        timeZone: row.time_zone,
        policy: JSON.parse(row.policy_json),
        version: row.version,
      });
    })
  );

  router.put(
    '/settings/institution',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR'),
    asyncHandler((req, res) => {
      const institutionName = sanitizeText(req.body?.institutionName, 160);
      const timeZone = sanitizeText(req.body?.timeZone, 64) || 'Asia/Kolkata';
      const policy = req.body?.policy;
      if (!institutionName || !policy || typeof policy !== 'object') {
        throw new AppError('VALIDATION_FAILED', 'Institution name and policy object are required.');
      }

      const prev = db
        .prepare('SELECT * FROM institution_settings WHERE institution_id = ?')
        .get(DEFAULT_INSTITUTION_ID) as any;

      const sanitizedPolicy = {
        separationRadius: Math.max(1, Math.min(5, Math.trunc(Number(policy.separationRadius ?? 1)))),
        sameGroupSeverity: policy.sameGroupSeverity === 'SOFT' ? 'SOFT' : 'HARD',
        sameSubjectSeverity: policy.sameSubjectSeverity === 'HARD' ? 'HARD' : 'SOFT',
        seatsPerInvigilator: Math.max(5, Math.min(100, Math.trunc(Number(policy.seatsPerInvigilator ?? 30)))),
        maxDutiesPerDay: Math.max(1, Math.min(6, Math.trunc(Number(policy.maxDutiesPerDay ?? 2)))),
        minDutyGapMinutes: Math.max(0, Math.min(240, Math.trunc(Number(policy.minDutyGapMinutes ?? 30)))),
        occupancyBalanceTolerancePct: Math.max(0, Math.min(100, Math.trunc(Number(policy.occupancyBalanceTolerancePct ?? 15)))),
        softWeights: {
          spreadGroup: Math.max(0, Math.min(100, Math.trunc(Number(policy.softWeights?.spreadGroup ?? 70)))),
          spreadSubject: Math.max(0, Math.min(100, Math.trunc(Number(policy.softWeights?.spreadSubject ?? 45)))),
          balanceOccupancy: Math.max(0, Math.min(100, Math.trunc(Number(policy.softWeights?.balanceOccupancy ?? 60)))),
          minimiseUnusedCapacity: Math.max(0, Math.min(100, Math.trunc(Number(policy.softWeights?.minimiseUnusedCapacity ?? 25)))),
          accessiblePreference: Math.max(0, Math.min(100, Math.trunc(Number(policy.softWeights?.accessiblePreference ?? 90)))),
          invigilatorBalance: Math.max(0, Math.min(100, Math.trunc(Number(policy.softWeights?.invigilatorBalance ?? 60)))),
        },
      };

      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE institution_settings SET institution_name = ?, time_zone = ?, policy_json = ?, version = version + 1, updated_at = ?
           WHERE institution_id = ?`
        ).run(institutionName, timeZone, JSON.stringify(sanitizedPolicy), nowIsoUtc(), DEFAULT_INSTITUTION_ID);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'settings.update',
          entityType: 'institution_settings',
          entityId: DEFAULT_INSTITUTION_ID,
          requestId: String(res.locals.requestId ?? ''),
          before: prev ? { institutionName: prev.institution_name, timeZone: prev.time_zone } : null,
          after: { institutionName, timeZone, policy: sanitizedPolicy },
        });
      });
      tx();

      const updated = db
        .prepare('SELECT * FROM institution_settings WHERE institution_id = ?')
        .get(DEFAULT_INSTITUTION_ID) as any;
      res.json({
        institutionName: updated.institution_name,
        timeZone: updated.time_zone,
        policy: JSON.parse(updated.policy_json),
        version: updated.version,
      });
    })
  );

  return router;
}
