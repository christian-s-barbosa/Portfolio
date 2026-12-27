import { AppError } from '@/domain/errors/appError';

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

function normalizePathname(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

export function shouldEnforceCsrf(method: string, pathname: string): boolean {
  const normalizedMethod = method.toUpperCase();
  if (!MUTATING_METHODS.has(normalizedMethod)) {
    return false;
  }

  const cleanPath = normalizePathname(pathname);
  if (cleanPath === '/api/contact' && normalizedMethod === 'POST') {
    return true;
  }

  return cleanPath === '/admin/api' || cleanPath.startsWith('/admin/api/');
}

function parseOrigin(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function isJsonContentType(contentType: string | null): boolean {
  if (contentType === null) {
    return false;
  }
  const mediaType = (contentType.split(';')[0] ?? '').trim().toLowerCase();
  return mediaType === 'application/json';
}

/**
 * Validação CSRF estrita (Fase 4):
 * 1. Se `Origin` estiver presente, valida EXCLUSIVAMENTE `new URL(origin).origin === allowedOrigin`
 *    (sem fallback para `Referer` quando `Origin` divergir ou for malformado);
 * 2. Somente quando `Origin` estiver ausente exige `Referer` com mesma origem;
 * 3. Exige `Content-Type` igual a `application/json` (com parâmetros opcionais como charset).
 */
export function assertCsrfValid(params: {
  readonly method: string;
  readonly pathname: string;
  readonly headers: Headers;
  readonly publicSiteUrl: string;
}): void {
  if (!shouldEnforceCsrf(params.method, params.pathname)) {
    return;
  }

  const allowedOrigin = parseOrigin(params.publicSiteUrl);
  if (allowedOrigin === null) {
    throw new AppError('INTERNAL_ERROR', 'Configuração de origem pública inválida.');
  }

  if (!isJsonContentType(params.headers.get('content-type'))) {
    throw new AppError('CSRF_FORBIDDEN', 'Content-Type application/json obrigatório.');
  }

  const originHeader = params.headers.get('origin');
  if (originHeader !== null) {
    const parsedOrigin = parseOrigin(originHeader.trim());
    if (parsedOrigin === null || parsedOrigin !== allowedOrigin) {
      throw new AppError('CSRF_FORBIDDEN', 'Origem da requisição não autorizada.');
    }
    return;
  }

  const refererHeader = params.headers.get('referer');
  if (refererHeader === null) {
    throw new AppError('CSRF_FORBIDDEN', 'Cabeçalho Origin/Referer ausente.');
  }

  const parsedRefererOrigin = parseOrigin(refererHeader.trim());
  if (parsedRefererOrigin === null || parsedRefererOrigin !== allowedOrigin) {
    throw new AppError('CSRF_FORBIDDEN', 'Referer da requisição não autorizado.');
  }
}
