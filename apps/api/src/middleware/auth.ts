import type { NextFunction, Request, Response } from 'express';
import { HEADERS, LIMITS, OPERATIONS, SESSION_COOKIE, type CurrentUser, type Role } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import { writeAudit } from '../platform/audit';
import { AppError, nowIsoUtc } from '../platform/errors';
import { parseCookies, sha256 } from '../platform/security';

declare global {
  namespace Express {
    interface Request {
      user?: CurrentUser;
      csrfToken?: string;
      sessionTokenHash?: string;
    }
  }
}

export function getPermissionsForRole(role: Role): string[] {
  const perms: string[] = [];
  for (const [opId, meta] of Object.entries(OPERATIONS)) {
    const access = meta.roles[role];
    if (access && access !== '-') perms.push(opId);
  }
  return perms;
}

export function createAuthMiddleware(db: Db) {
  const authenticate = (req: Request, _res: Response, next: NextFunction): void => {
    const cookies = parseCookies(req.header('cookie'));
    const rawToken = cookies[SESSION_COOKIE];
    if (!rawToken) {
      next(new AppError('AUTH_REQUIRED', 'Please sign in to continue.'));
      return;
    }

    const tokenHash = sha256(rawToken);
    const row = db
      .prepare(
        `SELECT s.token_hash, s.csrf_token, s.last_seen_at, s.expires_at,
                u.id, u.email, u.full_name, u.role, u.status, u.must_change_password
         FROM user_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`
      )
      .get(tokenHash) as
      | {
          token_hash: string;
          csrf_token: string;
          last_seen_at: string;
          expires_at: string;
          id: string;
          email: string;
          full_name: string;
          role: Role;
          status: string;
          must_change_password: number;
        }
      | undefined;

    if (!row) {
      next(new AppError('AUTH_SESSION_EXPIRED', 'Your session has expired. Please sign in again.'));
      return;
    }

    if (row.status !== 'ACTIVE') {
      db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(tokenHash);
      next(new AppError('AUTH_ACCOUNT_DISABLED', 'This account is inactive. Contact your administrator.'));
      return;
    }

    const nowMs = Date.now();
    const idleLimitMs = LIMITS.SESSION_IDLE_MINUTES * 60_000;
    const lastSeenMs = Date.parse(row.last_seen_at);
    const expiresMs = Date.parse(row.expires_at);
    if (nowMs > expiresMs || nowMs - lastSeenMs > idleLimitMs) {
      db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(tokenHash);
      next(new AppError('AUTH_SESSION_EXPIRED', 'Your session timed out due to inactivity. Please sign in again.'));
      return;
    }

    // Update last seen timestamp (throttled to >30s to keep writes minimal at 120fps)
    if (nowMs - lastSeenMs > 30_000) {
      db.prepare('UPDATE user_sessions SET last_seen_at = ? WHERE token_hash = ?').run(nowIsoUtc(), tokenHash);
    }

    req.user = {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      role: row.role,
      mustChangePassword: row.must_change_password === 1,
      permissions: getPermissionsForRole(row.role),
    };
    req.csrfToken = row.csrf_token;
    req.sessionTokenHash = tokenHash;

    // Enforce password change gate
    const fullPath = `${req.baseUrl}${req.path}`;
    const allowedWhileChanging =
      fullPath.endsWith('/auth/me') ||
      fullPath.endsWith('/auth/logout') ||
      fullPath.endsWith('/auth/password');
    if (req.user.mustChangePassword && !allowedWhileChanging) {
      next(
        new AppError(
          'AUTH_PASSWORD_CHANGE_REQUIRED',
          'You must change your temporary password before continuing.'
        )
      );
      return;
    }

    // CSRF validation on state-changing requests
    const isSafe = req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS';
    if (!isSafe) {
      const provided = req.header(HEADERS.CSRF) || '';
      if (!provided || provided !== row.csrf_token) {
        next(new AppError('CSRF_TOKEN_INVALID', 'Invalid or missing CSRF token. Refresh the page and retry.'));
        return;
      }
    }

    next();
  };

  const requireRoles = (...roles: Role[]) => {
    const allowed = new Set<Role>(roles);
    return (req: Request, res: Response, next: NextFunction): void => {
      if (!req.user) {
        next(new AppError('AUTH_REQUIRED', 'Please sign in to continue.'));
        return;
      }
      if (!allowed.has(req.user.role)) {
        writeAudit(db, {
          actorId: req.user.id,
          actorName: req.user.fullName,
          actorRole: req.user.role,
          action: 'auth.forbidden',
          entityType: 'route',
          entityId: `${req.method} ${req.originalUrl}`,
          requestId: String(res.locals.requestId ?? ''),
          outcome: 'DENIED',
        });
        next(new AppError('FORBIDDEN', 'You do not have permission to perform this action.'));
        return;
      }
      next();
    };
  };

  return { authenticate, requireRoles };
}
