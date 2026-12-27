import type { ProjectRepository } from '@/application/ports/projectRepository';
import { sortPublishedProjects } from '@/domain/project/projectRules';

export interface SitemapEntry {
  readonly url: string;
  readonly lastmod?: string;
}

export class GetSitemapEntriesUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository,
    private readonly publicSiteUrl: string,
  ) {}

  async execute(): Promise<readonly SitemapEntry[]> {
    const base = this.publicSiteUrl.replace(/\/+$/, '');
    const published = sortPublishedProjects(
      await this.projectRepository.listSummariesByStatus('published'),
    );

    const latestUpdate = published.reduce<string | undefined>((acc, item) => {
      if (acc === undefined || item.updatedAt > acc) {
        return item.updatedAt;
      }
      return acc;
    }, undefined);

    const entries: SitemapEntry[] = [
      {
        url: `${base}/`,
        ...(latestUpdate !== undefined ? { lastmod: latestUpdate } : {}),
      },
      {
        url: `${base}/projetos`,
        ...(latestUpdate !== undefined ? { lastmod: latestUpdate } : {}),
      },
    ];

    for (const project of published) {
      entries.push({
        url: `${base}/projetos/${encodeURIComponent(project.slug)}`,
        lastmod: project.updatedAt,
      });
    }

    return entries;
  }
}
