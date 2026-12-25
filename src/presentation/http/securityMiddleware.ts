import { randomUUID } from 'node:crypto';
import type { LoggerPort } from '@/application/ports/systemPorts';
import {
  buildCspHeader,
  loadCspHashesManifest,
  resolveCspProfile,
} from '@/presentation/http/cspBuilder';
import {
  isApiPathname,
  mapErrorToHttpResponse,
} from '@/presentation/http/errorMapper';

export interface SecurityMiddlewareDeps {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly isStubMode: boolean;
  readonly mediaPublicUrl: string;
  readonly r2AccountId: string;
  readonly logger: LoggerPort;
  readonly manifestPath?: string;
  readonly requestId?: string;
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

  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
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

const FALLBACK_LOCKDOWN_CSP =
  "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

export async function executeSecurityMiddleware(
  pathname: string,
  next: () => Promise<Response>,
  deps: SecurityMiddlewareDeps,
): Promise<{ requestId: string; response: Response }> {
  const requestId = deps.requestId ?? randomUUID();
  const isApi = isApiPathname(pathname);

  let cspHeader: string | null = null;
  let response: Response;

  try {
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
