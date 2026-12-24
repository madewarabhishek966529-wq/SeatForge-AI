import { API_BASE_PATH, HEADERS, type ErrorDetail } from '@seatforge/shared-types';

const BASE = import.meta.env.VITE_API_BASE_URL || API_BASE_PATH;

let csrfToken = '';
export function setCsrfToken(token: string) {
  csrfToken = token;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: ErrorDetail[];
  public readonly requestId: string;

  constructor(status: number, code: string, message: string, details: ErrorDetail[] = [], requestId = '') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export interface RequestOptions {
  method?: string;
  body?: unknown;
  idempotencyKey?: string;
  ifMatch?: string;
  signal?: AbortSignal;
}

export async function apiRequest<T = any>(path: string, opts: RequestOptions = {}): Promise<T> {
  const method = opts.method || 'GET';
  const headers: Record<string, string> = {};
  const isFormData = typeof FormData !== 'undefined' && opts.body instanceof FormData;

  if (!isFormData && opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET' && method !== 'HEAD' && csrfToken) {
    headers[HEADERS.CSRF] = csrfToken;
  }
  if (opts.idempotencyKey) headers[HEADERS.IDEMPOTENCY_KEY] = opts.idempotencyKey;
  if (opts.ifMatch) headers[HEADERS.IF_MATCH] = opts.ifMatch;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: isFormData ? (opts.body as FormData) : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
  });

  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let code = 'INTERNAL_ERROR';
    let message = `Request failed (${res.status})`;
    let details: ErrorDetail[] = [];
    let requestId = res.headers.get(HEADERS.REQUEST_ID) || '';
    if (contentType.includes('application/json')) {
      try {
        const json = await res.json();
        if (json?.error) {
          code = json.error.code || code;
          message = json.error.message || message;
          details = Array.isArray(json.error.details) ? json.error.details : [];
          requestId = json.error.requestId || requestId;
        }
      } catch {}
    }
    throw new ApiError(res.status, code, message, details, requestId);
  }

  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return (await res.text()) as T;
}

export async function downloadFile(
  path: string,
  fallbackName: string
): Promise<{ checksum: string | null; planHash: string | null; fileName: string }> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers: csrfToken ? { [HEADERS.CSRF]: csrfToken } : undefined,
  });
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new ApiError(
      res.status,
      json?.error?.code || 'EXPORT_GENERATION_FAILED',
      json?.error?.message || `Download failed (${res.status})`,
      json?.error?.details || [],
      json?.error?.requestId || ''
    );
  }
  const blob = await res.blob();
  const disp = res.headers.get('content-disposition') || '';
  const match = disp.match(/filename="([^"]+)"/i);
  const fileName = match ? match[1]! : fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return {
    checksum: res.headers.get(HEADERS.EXPORT_CHECKSUM),
    planHash: res.headers.get(HEADERS.PLAN_HASH),
    fileName,
  };
}

export function newIdempotencyKey(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
