export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'BAD_REQUEST'
  | 'UNAUTHENTICATED'
  | 'SESSION_EXPIRED'
  | 'CSRF_FORBIDDEN'
  | 'ORIGIN_FORBIDDEN'
  | 'NOT_FOUND'
  | 'SLUG_CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMITED'
  | 'ANTI_SPAM_FAILED'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export const APP_ERROR_BRAND = Symbol.for('portfolio.AppError');

export const APP_ERROR_HTTP_STATUS: Readonly<Record<AppErrorCode, number>> = {
  VALIDATION_ERROR: 422,
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  SESSION_EXPIRED: 401,
  CSRF_FORBIDDEN: 403,
  ORIGIN_FORBIDDEN: 403,
  NOT_FOUND: 404,
  SLUG_CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  ANTI_SPAM_FAILED: 422,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

export interface AppErrorOptions {
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
  readonly details?: Readonly<Record<string, unknown>>;
  readonly retryAfterSec?: number;
  readonly cause?: unknown;
}

export class AppError extends Error {
  readonly [APP_ERROR_BRAND] = true;
  readonly code: AppErrorCode;
  readonly statusCode: number;
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
  readonly details?: Readonly<Record<string, unknown>>;
  readonly retryAfterSec?: number;

  constructor(code: AppErrorCode, message: string, options?: AppErrorOptions) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = APP_ERROR_HTTP_STATUS[code];
    if (options?.fieldErrors !== undefined) {
      this.fieldErrors = options.fieldErrors;
    }
    if (options?.details !== undefined) {
      this.details = options.details;
    }
    if (options?.retryAfterSec !== undefined) {
      this.retryAfterSec = options.retryAfterSec;
    }
  }
}

/**
 * Reconhece instâncias de AppError inclusive entre bundles distintos no mesmo processo
 * Node.js (ex.: dist/server/server.mjs compartilhando singleton SSM com dist/server/entry.mjs).
 */
export function isAppError(error: unknown): error is AppError {
  if (error instanceof AppError) {
    return true;
  }
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const candidate = error as Partial<AppError> & { [APP_ERROR_BRAND]?: unknown };
  return (
    candidate[APP_ERROR_BRAND] === true &&
    typeof candidate.code === 'string' &&
    Object.hasOwn(APP_ERROR_HTTP_STATUS, candidate.code) &&
    typeof candidate.statusCode === 'number' &&
    typeof candidate.message === 'string'
  );
}
