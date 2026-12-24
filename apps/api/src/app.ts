import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { API_BASE_PATH, HEADERS } from '@seatforge/shared-types';
import { ENGINE_VERSION } from '@seatforge/allocation-engine';
import { openDatabase, type Db } from './db/database';
import { seedIfEmpty } from './db/seed';
import { createAuthMiddleware } from './middleware/auth';
import { AppError, errorHandler } from './platform/errors';
import { createRateLimiter, securityHeaders } from './platform/security';
import { createAuthRouter } from './routes/auth';
import { createDashboardRouter } from './routes/dashboard';
import { createUsersRouter } from './routes/users';
import { createSessionsRouter } from './routes/sessions';
import { createRoomsRouter } from './routes/rooms';
import { createCandidatesRouter } from './routes/candidates';
import { createAllocationRouter } from './routes/allocation';
import { createRosterRouter } from './routes/roster';
import { createPublishingRouter } from './routes/publishing';
import { createExportsRouter } from './routes/exports';
import { createAuditRouter } from './routes/audit';

export interface CreateAppOptions {
  dbPath?: string;
  seed?: boolean;
  disableRateLimit?: boolean;
}

export function createApp(options: CreateAppOptions = {}): { app: express.Express; db: Db; close: () => void } {
  const dbPath =
    options.dbPath ||
    process.env.SQLITE_DB_PATH ||
    path.resolve(process.cwd(), 'db/seatforge.sqlite');

  const db = openDatabase(dbPath);
  if (options.seed !== false) {
    seedIfEmpty(db, false);
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);

  const allowedOrigins = new Set([
    process.env.CORS_ORIGIN || 'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);
  app.use(
    cors({
      credentials: true,
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) callback(null, true);
        else callback(new Error('Origin not allowed'));
      },
      exposedHeaders: [HEADERS.REQUEST_ID, HEADERS.ETAG, HEADERS.PLAN_HASH, HEADERS.EXPORT_CHECKSUM],
    })
  );

  // Skip JSON body parsing on multipart uploads so our streaming parser receives raw bytes
  app.use((req, res, next) => {
    const ct = req.header('content-type') || '';
    if (ct.toLowerCase().includes('multipart/form-data')) {
      next();
      return;
    }
    express.json({ limit: '5mb' })(req, res, next);
  });

  app.use((req, res, next) => {
    const requestId = req.header(HEADERS.REQUEST_ID) || randomUUID();
    res.setHeader(HEADERS.REQUEST_ID, requestId);
    res.locals.requestId = requestId;
    next();
  });

  app.use(
    API_BASE_PATH,
    createRateLimiter({
      windowMs: 60_000,
      max: 600,
      keyPrefix: 'api',
      disabled: options.disableRateLimit,
    })
  );

  const auth = createAuthMiddleware(db);

  // Public health check
  app.get(`${API_BASE_PATH}/health`, (_req, res) => {
    try {
      db.prepare('SELECT 1 as ok').get();
      res.json({
        status: 'ok',
        version: '1.0.0',
        engineVersion: ENGINE_VERSION,
        database: 'ok',
      });
    } catch {
      res.status(503).json({
        status: 'degraded',
        version: '1.0.0',
        engineVersion: ENGINE_VERSION,
        database: 'down',
      });
    }
  });

  app.use(`${API_BASE_PATH}/auth`, createAuthRouter(db, auth, options.disableRateLimit));
  app.use(API_BASE_PATH, createDashboardRouter(db, auth));
  app.use(API_BASE_PATH, createUsersRouter(db, auth));
  app.use(API_BASE_PATH, createSessionsRouter(db, auth));
  app.use(API_BASE_PATH, createRoomsRouter(db, auth));
  app.use(API_BASE_PATH, createCandidatesRouter(db, auth));
  app.use(API_BASE_PATH, createAllocationRouter(db, auth));
  app.use(API_BASE_PATH, createRosterRouter(db, auth));
  app.use(API_BASE_PATH, createPublishingRouter(db, auth));
  app.use(API_BASE_PATH, createExportsRouter(db, auth));
  app.use(API_BASE_PATH, createAuditRouter(db, auth));

  app.use(`${API_BASE_PATH}/*`, (_req, _res, next) => {
    next(new AppError('NOT_FOUND', 'API endpoint not found.'));
  });

  app.use(errorHandler);

  return {
    app,
    db,
    close: () => db.close(),
  };
}
