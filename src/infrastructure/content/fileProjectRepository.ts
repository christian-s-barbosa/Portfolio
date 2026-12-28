import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { ProjectRepository } from '@/application/ports/projectRepository';
import { sortPublishedProjects } from '@/domain/project/projectRules';
import {
  PROJECT_AREAS,
  PROJECT_STATUSES,
  type ImageAsset,
  type Project,
  type ProjectStatus,
  type ProjectSummary,
  type StaticImageMime,
} from '@/domain/project/projectTypes';
import { isValidSlug } from '@/domain/project/slug';

const projectFrontmatterSchema = z.object({
  id: z.string().trim().min(1).optional(),
  slug: z.string().trim().refine(isValidSlug, 'Slug inválido no frontmatter do projeto.'),
  title: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(320),
  areas: z.array(z.enum(PROJECT_AREAS)).min(1),
  tags: z.array(z.string().trim().min(1)).max(15).default([]),
  projectDate: z
    .string()
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
  featured: z.boolean().default(false),
  status: z.enum(PROJECT_STATUSES).default('published'),
  publishedAt: z.string().trim().optional(),
  updatedAt: z.string().trim().optional(),
  createdAt: z.string().trim().optional(),
  repoUrl: z.url().optional(),
  demoUrl: z.url().optional(),
  coverImage: z.string().trim().min(1).optional(),
  coverAlt: z.string().trim().min(1).max(200).optional(),
});

function inferImageMime(assetPath: string): StaticImageMime {
  const ext = path.extname(assetPath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.avif') return 'image/avif';
  if (ext === '.svg') return 'image/svg+xml';
  return 'image/webp';
}

function unquoteYamlScalar(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseYamlValue(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    const inner = trimmed.slice(1, -1).trim();
    if (inner.length === 0) return [];
    return inner.split(',').map((item) => unquoteYamlScalar(item));
  }
  return unquoteYamlScalar(trimmed);
}

export function parseProjectMarkdownFile(
  rawMarkdown: string,
  fileName: string,
  options: { readonly basePath: string; readonly publicDir: string },
): Project {
  const normalized = rawMarkdown.replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(normalized);
  if (match === null) {
    throw new Error(`[fileProjectRepository] Frontmatter ausente ou inválido em ${fileName}.`);
  }

  const frontmatterRaw = match[1] ?? '';
  const bodyRaw = match[2] ?? '';

  const fields: Record<string, unknown> = {};
  let currentArrayKey: string | null = null;

  for (const rawLine of frontmatterRaw.split('\n')) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#')) {
      continue;
    }

    if (trimmed.startsWith('- ') && currentArrayKey !== null) {
      const existing = fields[currentArrayKey];
      if (Array.isArray(existing)) {
        existing.push(unquoteYamlScalar(trimmed.slice(2)));
      }
      continue;
    }

    currentArrayKey = null;
    const colonIdx = rawLine.indexOf(':');
    if (colonIdx === -1) {
      continue;
    }

    const key = rawLine.slice(0, colonIdx).trim();
    const rest = rawLine.slice(colonIdx + 1).trim();
    if (rest.length === 0) {
      fields[key] = [];
      currentArrayKey = key;
    } else {
      fields[key] = parseYamlValue(rest);
    }
  }

  const parsed = projectFrontmatterSchema.parse(fields);

  const sections = extractCaseStudySections(bodyRaw);
  const nowIso = parsed.updatedAt ?? parsed.publishedAt ?? '2026-01-01T00:00:00.000Z';

  let coverImage: ImageAsset | undefined;
  if (parsed.coverImage !== undefined) {
    const isExternal =
      parsed.coverImage.startsWith('http://') || parsed.coverImage.startsWith('https://');
    const cleanRel = parsed.coverImage.replace(/^\/+/, '');
    const normalizedBase =
      options.basePath === '/' ? '/' : `/${options.basePath.replace(/^\/+|\/+$/g, '')}/`;
    const resolvedUrl = isExternal ? parsed.coverImage : `${normalizedBase}${cleanRel}`;

    let sizeBytes = 1024;
    if (!isExternal) {
      try {
        sizeBytes = statSync(path.join(options.publicDir, cleanRel)).size;
      } catch {
        sizeBytes = 1024;
      }
    }

    coverImage = {
      key: cleanRel,
      url: resolvedUrl,
      alt: parsed.coverAlt ?? `Capa ilustrativa do projeto ${parsed.title}`,
      mimeType: inferImageMime(parsed.coverImage),
      sizeBytes,
    };
  }

  return {
    id: parsed.id ?? parsed.slug,
    slug: parsed.slug,
    title: parsed.title,
    summary: parsed.summary,
    areas: parsed.areas,
    tags: parsed.tags,
    ...(coverImage !== undefined ? { coverImage } : {}),
    ...(parsed.projectDate !== undefined ? { projectDate: parsed.projectDate } : {}),
    featured: parsed.featured,
    status: parsed.status,
    ...(parsed.publishedAt !== undefined ? { publishedAt: parsed.publishedAt } : {}),
    createdAt: parsed.createdAt ?? nowIso,
    updatedAt: nowIso,
    contextProblem: sections.contextProblem,
    solution: sections.solution,
    resultsMetrics: sections.resultsMetrics,
    gallery: [],
    ...(parsed.repoUrl !== undefined ? { repoUrl: parsed.repoUrl } : {}),
    ...(parsed.demoUrl !== undefined ? { demoUrl: parsed.demoUrl } : {}),
  };
}

function extractCaseStudySections(body: string): {
  readonly contextProblem: string;
  readonly solution: string;
  readonly resultsMetrics: string;
} {
  const buckets = {
    contextProblem: [] as string[],
    solution: [] as string[],
    resultsMetrics: [] as string[],
  };

  let active: keyof typeof buckets | null = null;

  for (const line of body.split('\n')) {
    const headingMatch = /^##\s+(.+)$/.exec(line.trim());
    if (headingMatch !== null) {
      const heading = (headingMatch[1] ?? '').toLowerCase();
      if (heading.includes('contexto') || heading.includes('problema')) {
        active = 'contextProblem';
        continue;
      }
      if (heading.includes('solu')) {
        active = 'solution';
        continue;
      }
      if (heading.includes('resultado') || heading.includes('métrica') || heading.includes('metrica')) {
        active = 'resultsMetrics';
        continue;
      }
    }

    if (active !== null) {
      buckets[active].push(line);
    }
  }

  return {
    contextProblem: buckets.contextProblem.join('\n').trim(),
    solution: buckets.solution.join('\n').trim(),
    resultsMetrics: buckets.resultsMetrics.join('\n').trim(),
  };
}

function toSummary(project: Project): ProjectSummary {
  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    areas: project.areas,
    tags: project.tags,
    ...(project.coverImage !== undefined ? { coverImage: project.coverImage } : {}),
    ...(project.projectDate !== undefined ? { projectDate: project.projectDate } : {}),
    featured: project.featured,
    status: project.status,
    ...(project.publishedAt !== undefined ? { publishedAt: project.publishedAt } : {}),
    updatedAt: project.updatedAt,
  };
}

export interface FileProjectRepositoryOptions {
  readonly projectsDir: string;
  readonly publicDir: string;
  readonly basePath: string;
}

export class FileProjectRepository implements ProjectRepository {
  private cachedProjects: readonly Project[] | null = null;

  constructor(private readonly options: FileProjectRepositoryOptions) {}

  private loadAll(): readonly Project[] {
    if (this.cachedProjects !== null) {
      return this.cachedProjects;
    }

    let entries: string[];
    try {
      entries = readdirSync(this.options.projectsDir)
        .filter((name) => name.endsWith('.md') && !name.startsWith('_'))
        .sort();
    } catch {
      this.cachedProjects = [];
      return this.cachedProjects;
    }

    const loaded: Project[] = [];
    const seenSlugs = new Set<string>();

    for (const fileName of entries) {
      const fullPath = path.join(this.options.projectsDir, fileName);
      const raw = readFileSync(fullPath, 'utf8');
      const project = parseProjectMarkdownFile(raw, fileName, {
        basePath: this.options.basePath,
        publicDir: this.options.publicDir,
      });

      if (seenSlugs.has(project.slug)) {
        throw new Error(`[fileProjectRepository] Slug duplicado encontrado: "${project.slug}".`);
      }
      seenSlugs.add(project.slug);
      loaded.push(project);
    }

    this.cachedProjects = loaded;
    return this.cachedProjects;
  }

  async listSummariesByStatus(status: ProjectStatus): Promise<readonly ProjectSummary[]> {
    const summaries = this.loadAll()
      .filter((item) => item.status === status)
      .map(toSummary);

    return status === 'published' ? sortPublishedProjects(summaries) : summaries;
  }

  async findById(id: string): Promise<Project | null> {
    return this.loadAll().find((item) => item.id === id) ?? null;
  }

  async findBySlug(slug: string): Promise<Project | null> {
    return this.loadAll().find((item) => item.slug === slug) ?? null;
  }

  async isSlugAvailable(slug: string, excludeProjectId?: string): Promise<boolean> {
    const existing = this.loadAll().find((item) => item.slug === slug);
    if (existing === undefined) return true;
    return excludeProjectId !== undefined && existing.id === excludeProjectId;
  }

  async getAllFullProjectsForBackup(): Promise<readonly Project[]> {
    return this.loadAll();
  }

  async createWithSlugLock(): Promise<void> {
    throw new Error('Operação de escrita indisponível no modo estático (GitHub Pages).');
  }

  async updateWithOptionalSlugRename(): Promise<void> {
    throw new Error('Operação de escrita indisponível no modo estático (GitHub Pages).');
  }

  async deleteWithSlugLock(): Promise<void> {
    throw new Error('Operação de escrita indisponível no modo estático (GitHub Pages).');
  }
}
