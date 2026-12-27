import { existsSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const DEFAULT_PUBLIC_SITE_URL = 'http://127.0.0.1:8080';
const ENTRY_PATH = path.resolve(process.cwd(), 'dist', 'server', 'entry.mjs');
const HAS_BUILD = existsSync(ENTRY_PATH);

describe('Rotas /admin SSR e /admin/api/** (integração sobre dist/server/entry.mjs)', () => {
  let server: http.Server | null = null;
  let baseUrl = '';
  const prevNodeEnv = process.env.NODE_ENV;
  const prevExtractionMode = process.env.CSP_HASH_EXTRACTION_MODE;

  beforeAll(async () => {
    if (!HAS_BUILD) {
      if (process.env.CI) {
        throw new Error('dist/server/entry.mjs ausente em CI; execute npm run build antes dos testes.');
      }
      return;
    }

    process.env.NODE_ENV = 'test';
    process.env.CSP_HASH_EXTRACTION_MODE = '1';

    const entryMod = (await import(pathToFileURL(ENTRY_PATH).href)) as {
      handler: (req: http.IncomingMessage, res: http.ServerResponse) => void;
    };

    server = http.createServer((req, res) => {
      entryMod.handler(req, res);
    });

    await new Promise<void>((resolve, reject) => {
      server!.once('error', reject);
      server!.listen(0, '127.0.0.1', () => resolve());
    });

    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (server !== null) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    process.env.NODE_ENV = prevNodeEnv;
    if (prevExtractionMode === undefined) {
      delete process.env.CSP_HASH_EXTRACTION_MODE;
    } else {
      process.env.CSP_HASH_EXTRACTION_MODE = prevExtractionMode;
    }
  });

  it('libera /admin/login e /admin/recuperar com noindex, no-store e zero style=""', async () => {
    if (!HAS_BUILD) return;

    const loginRes = await fetch(`${baseUrl}/admin/login`);
    const loginHtml = await loginRes.text();
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get('cache-control')).toBe('no-store');
    expect(loginRes.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(loginHtml).toContain('Acesso do Proprietário');
    expect(loginHtml).toContain('<astro-island');
    expect(loginHtml).not.toMatch(/\sstyle\s*=/i);

    const recRes = await fetch(`${baseUrl}/admin/recuperar?token=abc123`);
    const recHtml = await recRes.text();
    expect(recRes.status).toBe(200);
    expect(recRes.headers.get('cache-control')).toBe('no-store');
    expect(recRes.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(recHtml).toContain('Definir Nova Senha');
    expect(recHtml).not.toMatch(/\sstyle\s*=/i);
  });

  it('protege SSR /admin e /admin/projetos/:id/preview com 302 relativo /admin/login sem sessão', async () => {
    if (!HAS_BUILD) return;

    const adminRes = await fetch(`${baseUrl}/admin`, { redirect: 'manual' });
    expect(adminRes.status).toBe(302);
    expect(adminRes.headers.get('location')).toBe('/admin/login');
    expect(adminRes.headers.get('cache-control')).toBe('no-store');
    expect(adminRes.headers.get('x-robots-tag')).toBe('noindex, nofollow');

    const previewRes = await fetch(
      `${baseUrl}/admin/projetos/01J0000000000000000000STUB/preview`,
      { redirect: 'manual' },
    );
    expect(previewRes.status).toBe(302);
    expect(previewRes.headers.get('location')).toBe('/admin/login');
  });

  it('retorna 401 JSON em todos os endpoints protegidos de /admin/api/** sem sessão', async () => {
    if (!HAS_BUILD) return;

    const protectedGets = [
      '/admin/api/auth/me',
      '/admin/api/projects',
      '/admin/api/projects/01J0000000000000000000STUB',
      '/admin/api/cv',
      '/admin/api/messages',
      '/admin/api/backup/export',
    ];

    for (const pathname of protectedGets) {
      const res = await fetch(`${baseUrl}${pathname}`);
      expect(res.status, `Esperava 401 em ${pathname}`).toBe(401);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
      const body = (await res.json()) as { error: { code: string } };
      expect(body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  it('impõe csrfGuard em /admin/api/auth/*, logout idempotente limpa cookie e recovery não enumera conta', async () => {
    if (!HAS_BUILD) return;

    // 1. Logout sem Origin -> 403 CSRF
    const logoutNoOrigin = await fetch(`${baseUrl}/admin/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(logoutNoOrigin.status).toBe(403);

    // 2. Logout com Origin válido e sem cookie -> 200 idempotente + limpa cookie
    const logoutOk = await fetch(`${baseUrl}/admin/api/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: DEFAULT_PUBLIC_SITE_URL,
      },
      body: '{}',
    });
    expect(logoutOk.status).toBe(200);
    const setCookie = logoutOk.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('portfolio_admin_session=');
    expect(setCookie).toContain('Path=/admin');
    expect(setCookie).toContain('Max-Age=0');
    expect(setCookie).toContain('HttpOnly');

    // 3. Login com JSON malformado -> 400
    const loginBadJson = await fetch(`${baseUrl}/admin/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: DEFAULT_PUBLIC_SITE_URL,
      },
      body: '{bad',
    });
    expect(loginBadJson.status).toBe(400);

    // 4. Login com credenciais inválidas -> 401 genérico
    const loginInvalid = await fetch(`${baseUrl}/admin/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: DEFAULT_PUBLIC_SITE_URL,
      },
      body: JSON.stringify({ email: 'desconhecido@example.com', password: 'wrong-password' }),
    });
    expect(loginInvalid.status).toBe(401);
    const loginErr = (await loginInvalid.json()) as { error: { code: string } };
    expect(loginErr.error.code).toBe('UNAUTHENTICATED');

    // 5. Recovery request -> 200 genérico (sem enumeração)
    const recReq = await fetch(`${baseUrl}/admin/api/auth/recovery/request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: DEFAULT_PUBLIC_SITE_URL,
      },
      body: JSON.stringify({ email: 'qualquer@example.com' }),
    });
    expect(recReq.status).toBe(200);

    // 6. Recovery confirm com token inválido -> 400
    const recConfirm = await fetch(`${baseUrl}/admin/api/auth/recovery/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: DEFAULT_PUBLIC_SITE_URL,
      },
      body: JSON.stringify({
        rawToken: 'a'.repeat(64),
        newPassword: 'nova-senha-super-segura-123',
      }),
    });
    expect(recConfirm.status).toBe(400);
  });
});
