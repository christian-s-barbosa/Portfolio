import type { SitemapEntry } from '@/application/use-cases/public/getSitemapEntries';
import { AppError } from '@/domain/errors/appError';
import type { ProjectArea } from '@/domain/project/projectTypes';

const AREA_LABELS: Readonly<Record<ProjectArea, string>> = {
  fullstack: 'Full-Stack',
  dados: 'Ciência de Dados',
  rpa: 'RPA',
};

export function formatAreaLabel(area: ProjectArea): string {
  return AREA_LABELS[area];
}

export function formatFileSize(sizeBytes: number): string {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return '0 KB';
  }
  if (sizeBytes < 1024) {
    return `${Math.round(sizeBytes)} B`;
  }
  const kb = sizeBytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1).replace('.', ',')} MB`;
}

export function buildCanonicalUrl(siteUrl: string, pathname: string): string {
  const base = siteUrl.replace(/\/+$/, '');
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${base}${normalizedPath}`;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(entries: readonly SitemapEntry[]): string {
  const urls = entries
    .map((entry) => {
      const locTag = `<loc>${escapeXml(entry.url)}</loc>`;
      const lastmodTag =
        entry.lastmod !== undefined ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
      return `  <url>${locTag}${lastmodTag}</url>`;
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildRobotsTxt(publicSiteUrl: string): string {
  const base = publicSiteUrl.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /api/',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

export async function parseJsonBodySafe(request: Request): Promise<unknown> {
  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    throw new AppError('BAD_REQUEST', 'Não foi possível ler o corpo da requisição.');
  }

  if (rawText.trim().length === 0) {
    throw new AppError('BAD_REQUEST', 'Corpo JSON obrigatório.');
  }

  try {
    return JSON.parse(rawText) as unknown;
  } catch {
    throw new AppError('BAD_REQUEST', 'JSON malformado na requisição.');
  }
}
