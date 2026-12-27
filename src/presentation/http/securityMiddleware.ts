import { randomUUID } from 'node:crypto';
import type { LoggerPort } from '@/application/ports/systemPorts';
import type { AdminSession } from '@/domain/auth/authTypes';
import { isAppError } from '@/domain/errors/appError';
import { extractAdminSessionCookie } from '@/presentation/http/cookies';
import {
  buildCspHeader,
  loadCspHashesManifest,
  resolveCspProfile,
} from '@/presentation/http/cspBuilder';
import { assertCsrfValid } from '@/presentation/http/csrfGuard';
import {
  isApiPathname,
  mapErrorToHttpResponse,
} from '@/presentation/http/errorMapper';

export interface AdminSessionValidator {
  execute(input: { readonly rawSessionToken: string | null | undefined }): Promise<{
    readonly session: AdminSession;
  }>;
}

export interface SecurityMiddlewareDeps {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly isStubMode: boolean;
  readonly publicSiteUrl: string;
  readonly mediaPublicUrl: string;
  readonly r2AccountId: string;
  readonly logger: LoggerPort;
  readonly manifestPath?: string;
  readonly requestId?: string;
  readonly method?: string;
  readonly headers?: Headers;
  readonly validateAdminSession?: AdminSessionValidator;
  readonly onAdminSession?: (session: AdminSession) => void;
}

const FALLBACK_LOCKDOWN_CSP =
  "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

function normalizePathname(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

export function isAdminPath(pathname: string): boolean {
  const clean = normalizePathname(pathname);
  return clean === '/admin' || clean.startsWith('/admin/');
}

export function isPublicAdminException(method: string, pathname: string): boolean {
  const upperMethod = method.toUpperCase();
  const clean = normalizePathname(pathname);
  if ((upperMethod === 'GET' || upperMethod === 'HEAD') && (clean === '/admin/login' || clean === '/admin/recuperar')) {
    return true;
  }
  if (
    upperMethod === 'POST' &&
    (clean === '/admin/api/auth/login' ||
      clean === '/admin/api/auth/logout' ||
      clean === '/admin/api/auth/recovery/request' ||
      clean === '/admin/api/auth/recovery/confirm')
  ) {
    return true;
  }
  return false;
}

export function applySecurityHeaders(
  response: Response,
  pathname: string,
  cspHeader: string | null,
): Response {
  const headers = new Headers(response.headers);

  if (cspHeader !== null) {
    headers.set('Content-Security-Policy', cspHeader);
  }
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  const isAdmin = isAdminPath(pathname);
  const isApi = isApiPathname(pathname);
  const isError = response.status >= 400;

  if (isAdmin || isApi || isError) {
    headers.set('Cache-Control', 'no-store');
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function executeSecurityMiddleware(
  pathname: string,
  next: () => Promise<Response>,
  deps: SecurityMiddlewareDeps,
): Promise<{ requestId: string; response: Response }> {
  const requestId = deps.requestId ?? randomUUID();
  const isApi = isApiPathname(pathname);
  const method = (deps.method ?? 'GET').toUpperCase();
  const headers = deps.headers ?? new Headers();

  let cspHeader: string | null = null;
  let response: Response;

  try {
    // Etapa 2a: Prepara CSP (fail-closed em production)
    const manifest = loadCspHashesManifest({
      nodeEnv: deps.nodeEnv,
      isExtractionMode: deps.isStubMode,
      ...(deps.manifestPath !== undefined ? { manifestPath: deps.manifestPath } : {}),
    });

    if (manifest !== null) {
      const profile = resolveCspProfile(pathname);
      cspHeader = buildCspHeader({
        profile,
        hashes: manifest[profile],
        mediaPublicUrl: deps.mediaPublicUrl,
        r2AccountId: deps.r2AccountId,
      });
    }

    // Etapa 3: csrfGuard obrigatório em mutações /admin/api/* e POST /api/contact
    assertCsrfValid({
      method,
      pathname,
      headers,
      publicSiteUrl: deps.publicSiteUrl,
    });

    // Etapa 4: adminAuthGuard em /admin e /admin/** (exceto as 6 exceções explícitas)
    if (
      isAdminPath(pathname) &&
      !isPublicAdminException(method, pathname) &&
      deps.validateAdminSession !== undefined
    ) {
      const rawSessionToken = extractAdminSessionCookie(headers.get('cookie'));
      try {
        const { session } = await deps.validateAdminSession.execute({ rawSessionToken });
        deps.onAdminSession?.(session);
      } catch (authError: unknown) {
        const isAuthFailure =
          isAppError(authError) &&
          (authError.code === 'UNAUTHENTICATED' || authError.code === 'SESSION_EXPIRED');

        if (isAuthFailure && !isApi) {
          // Redirect relativo /admin/login (nunca usa request.url que apontaria para 127.0.0.1/Lambda URL)
          response = new Response(null, {
            status: 302,
            headers: {
              Location: '/admin/login',
              'Cache-Control': 'no-store',
              'X-Robots-Tag': 'noindex, nofollow',
            },
          });
          const effectiveCsp =
            cspHeader !== null
              ? cspHeader
              : deps.isStubMode && deps.nodeEnv !== 'production'
                ? null
                : FALLBACK_LOCKDOWN_CSP;
          return {
            requestId,
            response: applySecurityHeaders(response, pathname, effectiveCsp),
          };
        }

        throw authError;
      }
    }

    response = await next();
  } catch (error: unknown) {
    response = mapErrorToHttpResponse(error, {
      isApiRequest: isApi,
      requestId,
      route: pathname,
      logger: deps.logger,
    });
  }

  const effectiveCsp =
    cspHeader !== null
      ? cspHeader
      : deps.isStubMode && deps.nodeEnv !== 'production'
        ? null
        : FALLBACK_LOCKDOWN_CSP;

  return {
    requestId,
    response: applySecurityHeaders(response, pathname, effectiveCsp),
  };
}
