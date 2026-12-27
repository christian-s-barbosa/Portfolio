import { describe, expect, it, vi } from 'vitest';
import type { LoggerPort } from '@/application/ports/systemPorts';
import type { AdminSession } from '@/domain/auth/authTypes';
import { AppError } from '@/domain/errors/appError';
import {
  ADMIN_SESSION_COOKIE_NAME,
  extractAdminSessionCookie,
  serializeAdminSessionCookie,
  serializeClearAdminSessionCookie,
} from '@/presentation/http/cookies';
import { assertCsrfValid } from '@/presentation/http/csrfGuard';
import {
  extractOptionalClientIp,
  requireClientIp,
} from '@/presentation/http/requestIp';
import { executeSecurityMiddleware } from '@/presentation/http/securityMiddleware';

function makeLogger(): LoggerPort {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
}

describe('HTTP guards (csrfGuard, cookies, requestIp e adminAuthGuard no middleware)', () => {
  it('csrfGuard aplica regra Origin-first estrita (sem fallback para Referer se Origin divergir) e exige application/json', () => {
    const site = 'https://portfolio.example.com';

    // Origin válido + JSON -> OK
    expect(() =>
      assertCsrfValid({
        method: 'POST',
        pathname: '/api/contact',
        headers: new Headers({
          Origin: site,
          'Content-Type': 'application/json; charset=utf-8',
        }),
        publicSiteUrl: site,
      }),
    ).not.toThrow();

    // Origin divergente + Referer válido -> 403 CSRF_FORBIDDEN (SEM fallback!)
    expect(() =>
      assertCsrfValid({
        method: 'DELETE',
        pathname: '/admin/api/projects/01P',
        headers: new Headers({
          Origin: 'https://evil.example',
          Referer: `${site}/admin`,
          'Content-Type': 'application/json',
        }),
        publicSiteUrl: site,
      }),
    ).toThrow(AppError);

    // Origin ausente + Referer válido -> OK
    expect(() =>
      assertCsrfValid({
        method: 'POST',
        pathname: '/admin/api/auth/logout',
        headers: new Headers({
          Referer: `${site}/admin`,
          'Content-Type': 'application/json',
        }),
        publicSiteUrl: site,
      }),
    ).not.toThrow();

    // Trailing slash em POST /api/contact/ NÃO pode burlar CSRF
    expect(() =>
      assertCsrfValid({
        method: 'POST',
        pathname: '/api/contact/',
        headers: new Headers({
          Origin: 'https://evil.example',
          'Content-Type': 'text/plain',
        }),
        publicSiteUrl: site,
      }),
    ).toThrow(AppError);

    // Content-Type inválido -> 403
    expect(() =>
      assertCsrfValid({
        method: 'POST',
        pathname: '/admin/api/auth/logout',
        headers: new Headers({
          Origin: site,
          'Content-Type': 'application/x-www-form-urlencoded',
        }),
        publicSiteUrl: site,
      }),
    ).toThrow(/Content-Type/i);
  });

  it('cookies.ts serializa e limpa cookie com HttpOnly, SameSite=Lax, Path=/admin e Secure', () => {
    const setCookie = serializeAdminSessionCookie({
      rawSessionToken: 'tok123',
      secure: true,
    });
    expect(setCookie).toContain(`${ADMIN_SESSION_COOKIE_NAME}=tok123`);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/admin');
    expect(setCookie).toContain('Secure');

    expect(extractAdminSessionCookie(`other=1; ${ADMIN_SESSION_COOKIE_NAME}=tok123`)).toBe(
      'tok123',
    );
    expect(serializeClearAdminSessionCookie({ secure: true })).toContain('Max-Age=0');
  });

  it('requestIp.ts é opcional em rotas públicas e fail-closed em production via requireClientIp', () => {
    expect(extractOptionalClientIp(new Headers())).toBeUndefined();
    expect(
      extractOptionalClientIp(
        new Headers({ 'CloudFront-Viewer-Address': '203.0.113.10:54321' }),
      ),
    ).toEqual({ rawIp: '203.0.113.10', rateLimitKeyIp: '203.0.113.10' });

    expect(() => requireClientIp(undefined, 'production')).toThrow(AppError);
    expect(requireClientIp(undefined, 'development')).toEqual({
      rawIp: '127.0.0.1',
      rateLimitKeyIp: '127.0.0.1',
    });
  });

  it('adminAuthGuard redireciona 302 relativo em SSR /admin sem sessão, devolve 401 JSON em /admin/api/* e libera exceções', async () => {
    const session: AdminSession = {
      tokenHash: 'sha',
      createdAt: '2026-06-15T10:00:00.000Z',
      lastActivityAt: '2026-06-15T10:00:00.000Z',
      absoluteExpiresAt: 2_000_000_000,
      idleExpiresAt: 2_000_000_000,
      expiresAt: 2_000_000_000,
    };

    const failValidator = {
      execute: vi.fn(async () => {
        throw new AppError('UNAUTHENTICATED', 'Autenticação obrigatória.');
      }),
    };

    // SSR /admin sem sessão -> 302 relativo /admin/login
    const ssrRedirect = await executeSecurityMiddleware(
      '/admin',
      async () => new Response('secret', { status: 200 }),
      {
        method: 'GET',
        headers: new Headers(),
        publicSiteUrl: 'https://portfolio.example.com',
        nodeEnv: 'test',
        isStubMode: false,
        mediaPublicUrl: 'https://media.example.com',
        r2AccountId: 'acc1234567890',
        logger: makeLogger(),
        validateAdminSession: failValidator,
      },
    );
    expect(ssrRedirect.response.status).toBe(302);
    expect(ssrRedirect.response.headers.get('Location')).toBe('/admin/login');
    expect(ssrRedirect.response.headers.get('Cache-Control')).toBe('no-store');
    expect(ssrRedirect.response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');

    // API /admin/api/projects sem sessão -> 401 JSON
    const api401 = await executeSecurityMiddleware(
      '/admin/api/projects',
      async () => new Response('secret', { status: 200 }),
      {
        method: 'GET',
        headers: new Headers(),
        publicSiteUrl: 'https://portfolio.example.com',
        nodeEnv: 'test',
        isStubMode: false,
        mediaPublicUrl: 'https://media.example.com',
        r2AccountId: 'acc1234567890',
        logger: makeLogger(),
        validateAdminSession: failValidator,
      },
    );
    expect(api401.response.status).toBe(401);
    expect(await api401.response.json()).toMatchObject({
      error: { code: 'UNAUTHENTICATED' },
    });

    // Exceção pública /admin/login e /admin/login/ não chamam validateAdminSession
    failValidator.execute.mockClear();
    const loginPage = await executeSecurityMiddleware(
      '/admin/login/',
      async () => new Response('<html>login</html>', { status: 200 }),
      {
        method: 'GET',
        headers: new Headers(),
        publicSiteUrl: 'https://portfolio.example.com',
        nodeEnv: 'test',
        isStubMode: false,
        mediaPublicUrl: 'https://media.example.com',
        r2AccountId: 'acc1234567890',
        logger: makeLogger(),
        validateAdminSession: failValidator,
      },
    );
    expect(loginPage.response.status).toBe(200);
    expect(failValidator.execute).not.toHaveBeenCalled();

    // Sessão válida chama onAdminSession
    const onAdminSession = vi.fn();
    const okAdmin = await executeSecurityMiddleware(
      '/admin',
      async () => new Response('<html>dashboard</html>', { status: 200 }),
      {
        method: 'GET',
        headers: new Headers({ Cookie: `${ADMIN_SESSION_COOKIE_NAME}=valid` }),
        publicSiteUrl: 'https://portfolio.example.com',
        nodeEnv: 'test',
        isStubMode: false,
        mediaPublicUrl: 'https://media.example.com',
        r2AccountId: 'acc1234567890',
        logger: makeLogger(),
        validateAdminSession: { execute: vi.fn(async () => ({ session })) },
        onAdminSession,
      },
    );
    expect(okAdmin.response.status).toBe(200);
    expect(onAdminSession).toHaveBeenCalledWith(session);
  });
});
