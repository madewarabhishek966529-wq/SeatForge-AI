// GENERATED from docs/architecture/openapi.yaml v1.0.0 by docs/architecture/tools/build.py. Do not edit by hand; send a change request to Role 02.

export const API_BASE_PATH = "/api/v1";
export const HEADERS = {
  IF_MATCH: "If-Match",
  ETAG: "ETag",
  IDEMPOTENCY_KEY: "Idempotency-Key",
  CSRF: "X-CSRF-Token",
  REQUEST_ID: "X-Request-Id",
  PLAN_HASH: "X-Plan-Hash",
  EXPORT_CHECKSUM: "X-Export-Checksum",
} as const;
export const SESSION_COOKIE = "sf_session";
export const LIMITS = {
  IMPORT_MAX_BYTES: 10 * 1024 * 1024,
  IMPORT_MAX_ROWS: 20000,
  IMPORT_PREVIEW_ROWS: 50,
  PAGE_SIZE_DEFAULT: 50,
  PAGE_SIZE_MAX: 100,
  SEAT_GRID_MAX: 50,
  SUBJECT_DURATION_MAX_MINUTES: 480,
  LOGIN_MAX_FAILURES: 5,
  LOGIN_LOCK_MINUTES: 15,
  SESSION_IDLE_MINUTES: 30,
  IDEMPOTENCY_TTL_HOURS: 24,
} as const;
