import type { ProjectRepository } from '@/application/ports/projectRepository';
import type { ProjectSummary } from '@/domain/project/projectTypes';

export class ListAdminProjectsUseCase {
  constructor(private readonly projectRepository: ProjectRepository) {}

  async execute(): Promise<readonly ProjectSummary[]> {
    const [published, drafts] = await Promise.all([
      this.projectRepository.listSummariesByStatus('published'),
      this.projectRepository.listSummariesByStatus('draft'),
    ]);

    return [...published, ...drafts].sort((a, b) => {
      if (a.updatedAt === b.updatedAt) {
        return a.id < b.id ? 1 : -1;
      }
      return a.updatedAt < b.updatedAt ? 1 : -1;
    });
  }
}
