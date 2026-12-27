import type { LoggerPort } from '@/application/ports/systemPorts';
import {
  isAppError,
  type AppErrorCode,
} from '@/domain/errors/appError';

export interface ErrorEnvelope {
  readonly error: {
    readonly code: AppErrorCode;
    readonly message: string;
    readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
    readonly details?: Readonly<Record<string, unknown>>;
  };
}

export interface ErrorMapperOptions {
  readonly isApiRequest: boolean;
  readonly requestId: string;
  readonly route: string;
  readonly logger: LoggerPort;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isApiPathname(pathname: string): boolean {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return (
    clean === '/api' ||
    clean.startsWith('/api/') ||
    clean === '/admin/api' ||
    clean.startsWith('/admin/api/')
  );
}

export function createJsonErrorResponse(
  statusCode: number,
  envelope: ErrorEnvelope,
  retryAfterSec?: number,
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
  });

  if (retryAfterSec !== undefined && Number.isFinite(retryAfterSec) && retryAfterSec > 0) {
    headers.set('Retry-After', String(Math.ceil(retryAfterSec)));
  }

  return new Response(JSON.stringify(envelope), {
    status: statusCode,
    headers,
  });
}

export function mapErrorToHttpResponse(
  error: unknown,
  options: ErrorMapperOptions,
): Response {
  if (isAppError(error)) {
    const envelope: ErrorEnvelope = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.fieldErrors !== undefined ? { fieldErrors: error.fieldErrors } : {}),
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    };

    if (error.statusCode >= 500) {
      options.logger.error('http.app_error', {
        requestId: options.requestId,
        route: options.route,
        statusCode: error.statusCode,
        errorCode: error.code,
      });
    }

    if (options.isApiRequest) {
      return createJsonErrorResponse(error.statusCode, envelope, error.retryAfterSec);
    }

    return createSafeHtmlErrorResponse(error.statusCode, error.message);
  }

  options.logger.error('http.unhandled_error', {
    requestId: options.requestId,
    route: options.route,
    statusCode: 500,
    errorCode: 'INTERNAL_ERROR',
    errorName: error instanceof Error ? error.name : 'UnknownError',
  });

  const genericMessage = 'Ocorreu um erro interno inesperado. Tente novamente em instantes.';
  if (options.isApiRequest) {
    return createJsonErrorResponse(500, {
      error: {
        code: 'INTERNAL_ERROR',
        message: genericMessage,
      },
    });
  }

  return createSafeHtmlErrorResponse(500, genericMessage);
}

function createSafeHtmlErrorResponse(statusCode: number, message: string): Response {
  const safeTitle = statusCode === 404 ? 'Página não encontrada' : 'Erro ao processar requisição';
  const body = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>${escapeHtml(safeTitle)}</title></head><body><main><h1>${escapeHtml(safeTitle)}</h1><p>${escapeHtml(message)}</p></main></body></html>`;

  return new Response(body, {
    status: statusCode,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
