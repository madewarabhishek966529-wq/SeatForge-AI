import type { NextFunction, Request, Response } from 'express';
import { ERROR_HTTP_STATUS, type ErrorCode, type ErrorDetail } from '@seatforge/shared-types';

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;
  public readonly details: ErrorDetail[];

  constructor(code: ErrorCode, message: string, details: ErrorDetail[] = [], statusOverride?: number) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = statusOverride ?? ERROR_HTTP_STATUS[code] ?? 500;
    this.details = details;
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => unknown | Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = String(res.locals.requestId ?? req.header('X-Request-Id') ?? 'unknown');
  if (err instanceof AppError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
        requestId,
      },
    });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  if (message.includes('Origin not allowed')) {
    res.status(403).json({
      error: { code: 'FORBIDDEN', message: 'Origin not allowed', details: [], requestId },
    });
    return;
  }
  console.error(`[${requestId}] Unhandled error:`, err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred. Share the request ID with an administrator.',
      details: [],
      requestId,
    },
  });
}

export function nowIsoUtc(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function param(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export function parsePage(query: Record<string, unknown>, maxPageSize = 100): { page: number; pageSize: number; offset: number } {
  const rawPage = Number(query.page ?? 1);
  const rawSize = Number(query.pageSize ?? 50);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.trunc(rawPage) : 1;
  const pageSize = Number.isFinite(rawSize) && rawSize >= 1 ? Math.min(maxPageSize, Math.trunc(rawSize)) : 50;
  return { page, pageSize, offset: (page - 1) * pageSize };
}
