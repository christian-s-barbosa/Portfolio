import { describe, expect, it } from 'vitest';
import { AppError } from '@/domain/errors/appError';
import {
  buildNoStoreNoIndexHeaders,
  buildPublicSsrHeaders,
  NO_STORE_CACHE_CONTROL,
  NOINDEX_ROBOTS_HEADER,
  PUBLIC_SSR_CACHE_CONTROL,
} from '@/presentation/http/cacheHeaders';
import {
  buildCanonicalUrl,
  buildRobotsTxt,
  buildSitemapXml,
  escapeXml,
  formatAreaLabel,
  formatFileSize,
  parseJsonBodySafe,
} from '@/presentation/http/publicFormatters';

describe('publicFormatters e cacheHeaders', () => {
  it('formata áreas e tamanhos de arquivo corretamente em pt-BR', () => {
    expect(formatAreaLabel('fullstack')).toBe('Full-Stack');
    expect(formatAreaLabel('dados')).toBe('Ciência de Dados');
    expect(formatAreaLabel('rpa')).toBe('RPA');

    expect(formatFileSize(0)).toBe('0 KB');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(312 * 1024)).toBe('312 KB');
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2,5 MB');
  });

  it('monta canonicalUrl, sitemap.xml com escape XML e robots.txt', () => {
    expect(buildCanonicalUrl('https://portfolio.dev/', '/projetos')).toBe(
      'https://portfolio.dev/projetos',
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
    expect(xml).toContain('<loc>https://portfolio.dev/</loc><lastmod>2026-12-27T00:00:00.000Z</lastmod>');
    expect(xml).toContain('<loc>https://portfolio.dev/projetos?a=1&amp;b=2</loc>');

    const robots = buildRobotsTxt('https://portfolio.dev/');
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).toContain('Sitemap: https://portfolio.dev/sitemap.xml');
  });

  it('parseJsonBodySafe aceita JSON válido e lança 400 BAD_REQUEST em corpo vazio ou malformado', async () => {
    const okReq = new Request('https://portfolio.dev/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ana' }),
    });
    await expect(parseJsonBodySafe(okReq)).resolves.toEqual({ name: 'Ana' });

    const emptyReq = new Request('https://portfolio.dev/api/contact', {
      method: 'POST',
      body: '   ',
    });
    await expect(parseJsonBodySafe(emptyReq)).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      statusCode: 400,
    });

    const badReq = new Request('https://portfolio.dev/api/contact', {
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

  it('gera presets de cabeçalhos de cache e no-store/noindex', () => {
    expect(buildPublicSsrHeaders()).toEqual({
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': PUBLIC_SSR_CACHE_CONTROL,
    });
    expect(buildNoStoreNoIndexHeaders()).toEqual({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': NO_STORE_CACHE_CONTROL,
      'X-Robots-Tag': NOINDEX_ROBOTS_HEADER,
    });
  });
});
