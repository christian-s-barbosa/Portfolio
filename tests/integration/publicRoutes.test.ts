import { existsSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLIC_SSR_CACHE_CONTROL } from '@/presentation/http/cacheHeaders';

const DEFAULT_PUBLIC_SITE_URL = 'http://127.0.0.1:8080';
const ENTRY_PATH = path.resolve(process.cwd(), 'dist', 'server', 'entry.mjs');
const HAS_BUILD = existsSync(ENTRY_PATH);

describe('Rotas públicas SSR e endpoints (integração sobre dist/server/entry.mjs)', () => {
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

  it('renderiza GET / com SEO, JSON-LD Person, seções públicas, ContactFormIsland e sem botão de CV quando ausente', async () => {
    if (!HAS_BUILD) return;

    const res = await fetch(`${baseUrl}/`);
    const html = await res.text();

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(PUBLIC_SSR_CACHE_CONTROL);
    expect(html).toContain('lang="pt-BR"');
    expect(html).toContain('Pular para o conteúdo principal');
    expect(html).toContain('"@type":"Person"');
    expect(html).toContain('Sobre e Trajetória');
    expect(html).toContain('Habilidades e Competências');
    expect(html).toContain('Projetos em Destaque');
    expect(html).toContain('Projeto Stub CSP');
    expect(html).toContain('<astro-island');
    expect(html).not.toContain('href="/cv"');
    expect(html.toLowerCase()).not.toContain('whatsapp');
  });

  it('renderiza GET /projetos com filtro por área, canonical fixo, zero ilhas React e zero style=""', async () => {
    if (!HAS_BUILD) return;

    const resAll = await fetch(`${baseUrl}/projetos`);
    const htmlAll = await resAll.text();
    expect(resAll.status).toBe(200);
    expect(resAll.headers.get('cache-control')).toBe(PUBLIC_SSR_CACHE_CONTROL);
    expect(htmlAll).toContain(`rel="canonical" href="${DEFAULT_PUBLIC_SITE_URL}/projetos"`);
    expect(htmlAll).toContain('Projeto Stub CSP');
    expect(htmlAll).not.toContain('<astro-island');
    expect(htmlAll).not.toMatch(/\sstyle\s*=/i);

    const resEmptyArea = await fetch(`${baseUrl}/projetos?area=dados`);
    const htmlEmptyArea = await resEmptyArea.text();
    expect(resEmptyArea.status).toBe(200);
    expect(htmlEmptyArea).toContain(`rel="canonical" href="${DEFAULT_PUBLIC_SITE_URL}/projetos"`);
    expect(htmlEmptyArea).toContain('Nenhum projeto publicado em Ciência de Dados');
    expect(htmlEmptyArea).toContain('Ver todas as áreas');
    expect(htmlEmptyArea).not.toContain('<astro-island');

    const resInvalidArea = await fetch(`${baseUrl}/projetos?area=nao-existe`);
    const htmlInvalidArea = await resInvalidArea.text();
    expect(resInvalidArea.status).toBe(200);
    expect(htmlInvalidArea).toContain('Projeto Stub CSP');
  });

  it('renderiza GET /projetos/stub-slug com CreativeWork + BreadcrumbList + Shiki sem style="" e 404 com noindex para slug ausente', async () => {
    if (!HAS_BUILD) return;

    const res = await fetch(`${baseUrl}/projetos/stub-slug`);
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(PUBLIC_SSR_CACHE_CONTROL);
    expect(html).toContain('"@type":"CreativeWork"');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain('property="og:image"');
    expect(html).toContain('<pre class="shiki" tabindex="0">');
    expect(html).not.toContain('<astro-island');
    expect(html).not.toMatch(/\sstyle\s*=/i);

    const res404 = await fetch(`${baseUrl}/projetos/slug-inexistente`);
    const html404 = await res404.text();
    expect(res404.status).toBe(404);
    expect(res404.headers.get('cache-control')).toBe('no-store');
    expect(res404.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(html404).toContain('name="robots" content="noindex, nofollow"');
    expect(html404).toContain('Projeto não encontrado');
  });

  it('entrega /404, /cv (404 quando ausente), /sitemap.xml e /robots.txt com cabeçalhos corretos', async () => {
    if (!HAS_BUILD) return;

    const res404 = await fetch(`${baseUrl}/pagina-que-nao-existe`);
    expect(res404.status).toBe(404);
    expect(res404.headers.get('cache-control')).toBe('no-store');
    expect(res404.headers.get('x-robots-tag')).toBe('noindex, nofollow');

    const resCv = await fetch(`${baseUrl}/cv`, { redirect: 'manual' });
    expect(resCv.status).toBe(404);
    expect(resCv.headers.get('cache-control')).toBe('no-store');
    expect(resCv.headers.get('x-robots-tag')).toBe('noindex, nofollow');

    const resSitemap = await fetch(`${baseUrl}/sitemap.xml`);
    const xml = await resSitemap.text();
    expect(resSitemap.status).toBe(200);
    expect(resSitemap.headers.get('content-type')).toContain('application/xml');
    expect(resSitemap.headers.get('cache-control')).toBe(PUBLIC_SSR_CACHE_CONTROL);
    expect(xml).toContain(`<loc>${DEFAULT_PUBLIC_SITE_URL}/</loc>`);
    expect(xml).toContain(`<loc>${DEFAULT_PUBLIC_SITE_URL}/projetos</loc>`);
    expect(xml).toContain(`<loc>${DEFAULT_PUBLIC_SITE_URL}/projetos/stub-slug</loc>`);

    const resRobots = await fetch(`${baseUrl}/robots.txt`);
    const robots = await resRobots.text();
    expect(resRobots.status).toBe(200);
    expect(resRobots.headers.get('content-type')).toContain('text/plain');
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).toContain(`Sitemap: ${DEFAULT_PUBLIC_SITE_URL}/sitemap.xml`);
  });

  it('valida POST /api/contact sob csrfGuard (403 sem Origin, 400 JSON inválido, 422 validação, 201 honeypot)', async () => {
    if (!HAS_BUILD) return;

    // 1. Sem Origin/Referer -> 403 CSRF_FORBIDDEN
    const resNoOrigin = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(resNoOrigin.status).toBe(403);

    // 2. JSON malformado -> 400 BAD_REQUEST
    const resBadJson = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: DEFAULT_PUBLIC_SITE_URL,
      },
      body: '{bad',
    });
    expect(resBadJson.status).toBe(400);
    expect(resBadJson.headers.get('cache-control')).toBe('no-store');

    // 3. Campos inválidos -> 422 VALIDATION_ERROR
    const resInvalid = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: DEFAULT_PUBLIC_SITE_URL,
      },
      body: JSON.stringify({
        name: 'A',
        email: 'invalido',
        message: 'curta',
        turnstileToken: '',
      }),
    });
    expect(resInvalid.status).toBe(422);
    const invalidJson = (await resInvalid.json()) as { error: { code: string; fieldErrors?: Record<string, string[]> } };
    expect(invalidJson.error.code).toBe('VALIDATION_ERROR');
    expect(invalidJson.error.fieldErrors).toBeDefined();

    // 4. Honeypot preenchido -> 201 Created silencioso com no-store/noindex
    const resHoneypot = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: DEFAULT_PUBLIC_SITE_URL,
      },
      body: JSON.stringify({
        name: 'Bot Visitante',
        email: 'bot@example.com',
        message: 'Mensagem suficientemente longa para passar no schema.',
        turnstileToken: 'dummy-token',
        website: 'https://spam.example',
      }),
    });
    expect(resHoneypot.status).toBe(201);
    expect(resHoneypot.headers.get('cache-control')).toBe('no-store');
    expect(resHoneypot.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    const created = (await resHoneypot.json()) as { id: string; receivedAt: string };
    expect(created.id).toBeTruthy();
    expect(created.receivedAt).toBeTruthy();
  });
});
