import type { StaticProfileContent } from '@/domain/content/profileContent';
import type { Project } from '@/domain/project/projectTypes';

export interface JsonLdPerson extends Record<string, unknown> {
  readonly '@context': 'https://schema.org';
  readonly '@type': 'Person';
  readonly name: string;
  readonly url: string;
  readonly jobTitle: string;
  readonly sameAs: readonly string[];
}

export interface JsonLdCreativeWork extends Record<string, unknown> {
  readonly '@context': 'https://schema.org';
  readonly '@type': 'CreativeWork';
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly inLanguage: 'pt-BR';
  readonly keywords: readonly string[];
  readonly image?: string;
  readonly datePublished?: string;
  readonly dateModified: string;
}

export interface JsonLdBreadcrumbItem extends Record<string, unknown> {
  readonly '@type': 'ListItem';
  readonly position: number;
  readonly name: string;
  readonly item: string;
}

export interface JsonLdBreadcrumbList extends Record<string, unknown> {
  readonly '@context': 'https://schema.org';
  readonly '@type': 'BreadcrumbList';
  readonly itemListElement: readonly JsonLdBreadcrumbItem[];
}

export interface SeoMetadata {
  readonly title: string;
  readonly description: string;
  readonly canonicalUrl?: string;
  readonly ogImageUrl?: string;
  readonly ogType: 'website' | 'article';
  readonly noindex?: boolean;
  readonly jsonLd?: readonly Record<string, unknown>[];
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

export function buildPersonJsonLd(
  siteUrl: string,
  profile: Pick<StaticProfileContent, 'fullName' | 'eyebrow' | 'channels'>,
): JsonLdPerson {
  const base = stripTrailingSlash(siteUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.fullName,
    url: `${base}/`,
    jobTitle: profile.eyebrow,
    sameAs: [profile.channels.linkedinUrl, profile.channels.githubUrl],
  };
}

export function buildCreativeWorkJsonLd(
  siteUrl: string,
  project: Pick<
    Project,
    'title' | 'summary' | 'slug' | 'tags' | 'coverImage' | 'publishedAt' | 'updatedAt'
  >,
): JsonLdCreativeWork {
  const base = stripTrailingSlash(siteUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: project.title,
    description: project.summary,
    url: `${base}/projetos/${encodeURIComponent(project.slug)}`,
    inLanguage: 'pt-BR',
    keywords: project.tags,
    ...(project.coverImage !== undefined ? { image: project.coverImage.url } : {}),
    ...(project.publishedAt !== undefined ? { datePublished: project.publishedAt } : {}),
    dateModified: project.updatedAt,
  };
}

export function buildBreadcrumbJsonLd(
  siteUrl: string,
  items: readonly { readonly name: string; readonly path: string }[],
): JsonLdBreadcrumbList {
  const base = stripTrailingSlash(siteUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: entry.name,
      item: `${base}${entry.path.startsWith('/') ? entry.path : `/${entry.path}`}`,
    })),
  };
}
