import { Router } from 'express';
import { LIMITS, type Role } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import { getPermissionsForRole, type createAuthMiddleware } from '../middleware/auth';
import { writeAudit } from '../platform/audit';
import { AppError, asyncHandler, nowIsoUtc } from '../platform/errors';
import {
  clearSessionCookie,
  createRateLimiter,
  DUMMY_PASSWORD_HASH,
  hashPassword,
  randomToken,
  sanitizeText,
  setSessionCookie,
  sha256,
  verifyPassword,
} from '../platform/security';

export function createAuthRouter(
  db: Db,
  auth: ReturnType<typeof createAuthMiddleware>,
  disableRateLimit = false
) {
  const router = Router();
  const loginLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 15,
    keyPrefix: 'login',
    disabled: disableRateLimit,
  });

  router.post(
    '/login',
    loginLimiter,
    asyncHandler((req, res) => {
      const email = sanitizeText(req.body?.email, 254).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const requestId = String(res.locals.requestId ?? '');

      if (!email || !password) {
        throw new AppError('VALIDATION_FAILED', 'Email and password are required.', [
          ...(!email ? [{ field: 'email', message: 'Enter your email address.' }] : []),
          ...(!password ? [{ field: 'password', message: 'Enter your password.' }] : []),
        ]);
      }

      const user = db
        .prepare(
          `SELECT id, email, password_hash, full_name, role, status, must_change_password,
                  failed_attempts, failed_window_start, locked_until
           FROM users WHERE email = ?`
        )
        .get(email) as
        | {
            id: string;
            email: string;
            password_hash: string;
            full_name: string;
            role: Role;
            status: string;
            must_change_password: number;
            failed_attempts: number;
            failed_window_start: string | null;
            locked_until: string | null;
          }
        | undefined;

      if (!user) {
        verifyPassword(password, DUMMY_PASSWORD_HASH);
        writeAudit(db, {
          action: 'auth.login',
          entityType: 'user',
          requestId,
          outcome: 'DENIED',
          after: { reason: 'UNKNOWN_EMAIL' },
        });
        throw new AppError('AUTH_INVALID_CREDENTIALS', 'Email or password is incorrect.');
      }

      const nowMs = Date.now();
      if (user.locked_until && Date.parse(user.locked_until) > nowMs) {
        const remainingSec = Math.ceil((Date.parse(user.locked_until) - nowMs) / 1000);
        throw new AppError(
          'AUTH_ACCOUNT_LOCKED',
          `Too many failed attempts. Try again in ${Math.max(1, Math.ceil(remainingSec / 60))} minute(s).`
        );
      }

      if (user.status !== 'ACTIVE') {
        throw new AppError('AUTH_ACCOUNT_DISABLED', 'This account is inactive. Contact your administrator.');
      }

      const valid = verifyPassword(password, user.password_hash);
      if (!valid) {
        const windowMs = LIMITS.LOGIN_LOCK_MINUTES * 60_000;
        const windowStartMs = user.failed_window_start ? Date.parse(user.failed_window_start) : 0;
        const inWindow = nowMs - windowStartMs < windowMs;
        const attempts = inWindow ? user.failed_attempts + 1 : 1;
        const lockedUntil =
          attempts >= LIMITS.LOGIN_MAX_FAILURES
            ? new Date(nowMs + windowMs).toISOString().replace(/\.\d{3}Z$/, 'Z')
            : null;
        db.prepare(
          `UPDATE users SET failed_attempts = ?, failed_window_start = ?, locked_until = ? WHERE id = ?`
        ).run(attempts, inWindow ? user.failed_window_start : nowIsoUtc(), lockedUntil, user.id);

        writeAudit(db, {
          actorId: user.id,
          actorName: user.full_name,
          actorRole: user.role,
          action: 'auth.login',
          entityType: 'user',
          entityId: user.id,
          requestId,
          outcome: 'DENIED',
          after: { attempts, locked: Boolean(lockedUntil) },
        });

        if (lockedUntil) {
          throw new AppError(
            'AUTH_ACCOUNT_LOCKED',
            `Too many failed attempts. Account locked for ${LIMITS.LOGIN_LOCK_MINUTES} minutes.`
          );
        }
        throw new AppError('AUTH_INVALID_CREDENTIALS', 'Email or password is incorrect.');
      }

      const rawToken = randomToken(32);
      const tokenHash = sha256(rawToken);
      const csrfToken = randomToken(16);
      const now = nowIsoUtc();
      const expiresAt = new Date(nowMs + 8 * 3600_000).toISOString().replace(/\.\d{3}Z$/, 'Z');

      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE users SET failed_attempts = 0, failed_window_start = NULL, locked_until = NULL, last_login_at = ? WHERE id = ?`
        ).run(now, user.id);
        db.prepare(
          `INSERT INTO user_sessions (token_hash, user_id, csrf_token, created_at, last_seen_at, expires_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(tokenHash, user.id, csrfToken, now, now, expiresAt);
        writeAudit(db, {
          actorId: user.id,
          actorName: user.full_name,
          actorRole: user.role,
          action: 'auth.login',
          entityType: 'user',
          entityId: user.id,
          requestId,
          outcome: 'SUCCESS',
        });
      });
      tx();

      setSessionCookie(res, rawToken);
      res.json({
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          role: user.role,
          mustChangePassword: user.must_change_password === 1,
          permissions: getPermissionsForRole(user.role),
        },
        csrfToken,
        idleTimeoutSeconds: LIMITS.SESSION_IDLE_MINUTES * 60,
      });
    })
  );

  router.post(
    '/logout',
    auth.authenticate,
    asyncHandler((req, res) => {
      if (req.sessionTokenHash) {
        db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(req.sessionTokenHash);
      }
      writeAudit(db, {
        actorId: req.user?.id,
        actorName: req.user?.fullName,
        actorRole: req.user?.role,
        action: 'auth.logout',
        entityType: 'user',
        entityId: req.user?.id,
        requestId: String(res.locals.requestId ?? ''),
      });
      clearSessionCookie(res);
      res.status(204).end();
    })
  );

  router.get(
    '/me',
    auth.authenticate,
    asyncHandler((req, res) => {
      res.json({
        user: req.user,
        csrfToken: req.csrfToken,
        idleTimeoutSeconds: LIMITS.SESSION_IDLE_MINUTES * 60,
      });
    })
  );

  router.post(
    '/password',
    auth.authenticate,
    asyncHandler((req, res) => {
      const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      const userId = req.user!.id;

      if (newPassword.length < 12) {
        throw new AppError('AUTH_PASSWORD_POLICY', 'New password must be at least 12 characters long.', [
          { field: 'newPassword', message: 'Use at least 12 characters.' },
        ]);
      }
      if (newPassword === currentPassword) {
        throw new AppError('AUTH_PASSWORD_POLICY', 'New password must be different from your current password.', [
          { field: 'newPassword', message: 'Choose a different password.' },
        ]);
      }

      const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as { password_hash: string };
      if (!verifyPassword(currentPassword, row.password_hash)) {
        throw new AppError('AUTH_INVALID_CREDENTIALS', 'Current password is incorrect.', [
          { field: 'currentPassword', message: 'Current password is incorrect.' },
        ]);
      }

      const nextHash = hashPassword(newPassword);
      const tx = db.transaction(() => {
        db.prepare(
          'UPDATE users SET password_hash = ?, must_change_password = 0, version = version + 1, updated_at = ? WHERE id = ?'
        ).run(nextHash, nowIsoUtc(), userId);
        // Revoke other active sessions on password change
        if (req.sessionTokenHash) {
          db.prepare('DELETE FROM user_sessions WHERE user_id = ? AND token_hash != ?').run(userId, req.sessionTokenHash);
        }
        writeAudit(db, {
          actorId: userId,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'auth.password_change',
          entityType: 'user',
          entityId: userId,
          requestId: String(res.locals.requestId ?? ''),
        });
      });
      tx();
      res.status(204).end();
    })
  );

  return router;
}
