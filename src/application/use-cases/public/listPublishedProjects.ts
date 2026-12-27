import type { ProjectRepository } from '@/application/ports/projectRepository';
import { filterProjectsByArea } from '@/domain/project/projectRules';
import type { ProjectAreaFilter } from '@/domain/project/projectSchemas';
import type { ProjectSummary } from '@/domain/project/projectTypes';

export interface ListPublishedProjectsResult {
  readonly projects: readonly ProjectSummary[];
  readonly activeArea: ProjectAreaFilter;
  readonly totalPublished: number;
}

export class ListPublishedProjectsUseCase {
  constructor(private readonly projectRepository: ProjectRepository) {}

  async execute(input: { readonly area?: string | null }): Promise<ListPublishedProjectsResult> {
    const published = await this.projectRepository.listSummariesByStatus('published');
    const filtered = filterProjectsByArea(published, input.area);

    return {
      projects: filtered.projects,
      activeArea: filtered.activeArea,
      totalPublished: published.length,
    };
  }
}
