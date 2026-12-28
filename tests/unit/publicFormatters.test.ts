import { describe, expect, it } from 'vitest';
import { AppError } from '@/domain/errors/appError';
import {
  buildCanonicalUrl,
  buildRobotsTxt,
  buildSitemapXml,
  escapeXml,
  formatAreaLabel,
  formatFileSize,
  parseJsonBodySafe,
} from '@/presentation/http/publicFormatters';
import {
  normalizeBasePath,
  resolveAbsoluteAssetUrl,
  withBase,
} from '@/presentation/http/urlHelper';

describe('publicFormatters e urlHelper', () => {
  it('formata áreas e tamanhos de arquivo corretamente em pt-BR', () => {
    expect(formatAreaLabel('fullstack')).toBe('Full-Stack');
    expect(formatAreaLabel('dados')).toBe('Ciência de Dados');
    expect(formatAreaLabel('rpa')).toBe('RPA');

    expect(formatFileSize(0)).toBe('0 KB');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(312 * 1024)).toBe('312 KB');
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2,5 MB');
  });

  it('normaliza base path e aplica withBase em rotas, âncoras e assets', () => {
    expect(normalizeBasePath(undefined)).toBe('/');
    expect(normalizeBasePath('/')).toBe('/');
    expect(normalizeBasePath('/Portfolio')).toBe('/Portfolio/');
    expect(normalizeBasePath('/Portfolio/')).toBe('/Portfolio/');

    expect(withBase('/', '/Portfolio')).toBe('/Portfolio/');
    expect(withBase('/projetos', '/Portfolio')).toBe('/Portfolio/projetos');
    expect(withBase('/#contato', '/Portfolio')).toBe('/Portfolio/#contato');
    expect(withBase('#contato', '/Portfolio')).toBe('#contato');
    expect(withBase('https://github.com/christian-s-barbosa', '/Portfolio')).toBe(
      'https://github.com/christian-s-barbosa',
    );
    expect(withBase('/projetos', '/')).toBe('/projetos');

    expect(
      resolveAbsoluteAssetUrl(
        'https://christian-s-barbosa.github.io',
        '/Portfolio/images/projects/fullstack-portal.svg',
      ),
    ).toBe('https://christian-s-barbosa.github.io/Portfolio/images/projects/fullstack-portal.svg');
  });

  it('monta canonicalUrl, sitemap.xml com escape XML e robots.txt', () => {
    expect(buildCanonicalUrl('https://christian-s-barbosa.github.io/Portfolio/', '/projetos')).toBe(
      'https://christian-s-barbosa.github.io/Portfolio/projetos',
    );
    expect(buildCanonicalUrl('https://portfolio.dev', 'projetos/a')).toBe(
      'https://portfolio.dev/projetos/a',
    );

    expect(escapeXml('<tag attr="a&b\'c">')).toBe(
      '&lt;tag attr=&quot;a&amp;b&apos;c&quot;&gt;',
    );

    const xml = buildSitemapXml([
      { url: 'https://portfolio.dev/', lastmod: '2026-12-27T00:00:00.000Z' },
      { url: 'https://portfolio.dev/projetos?a=1&b=2' },
    ]);
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain(
      '<loc>https://portfolio.dev/</loc><lastmod>2026-12-27T00:00:00.000Z</lastmod>',
    );
    expect(xml).toContain('<loc>https://portfolio.dev/projetos?a=1&amp;b=2</loc>');

    const robots = buildRobotsTxt('https://christian-s-barbosa.github.io/Portfolio/');
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain(
      'Sitemap: https://christian-s-barbosa.github.io/Portfolio/sitemap.xml',
    );
  });

  it('parseJsonBodySafe aceita JSON válido e lança 400 BAD_REQUEST em corpo vazio ou malformado', async () => {
    const okReq = new Request('https://portfolio.dev/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ana' }),
    });
    await expect(parseJsonBodySafe(okReq)).resolves.toEqual({ name: 'Ana' });

    const emptyReq = new Request('https://portfolio.dev/test', {
      method: 'POST',
      body: '   ',
    });
    await expect(parseJsonBodySafe(emptyReq)).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      statusCode: 400,
    });

    const badReq = new Request('https://portfolio.dev/test', {
      method: 'POST',
      body: '{invalid',
    });
    try {
      await parseJsonBodySafe(badReq);
      expect.unreachable('Deveria lançar AppError');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe('BAD_REQUEST');
    }
  });
});
