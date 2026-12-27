import type { ProjectRepository } from '@/application/ports/projectRepository';
import { renderCaseStudySections } from '@/domain/content/markdown';
import { AppError } from '@/domain/errors/appError';
import type { Project, RenderedCaseStudyHtml } from '@/domain/project/projectTypes';

export interface GetAdminProjectResult {
  readonly project: Project;
  readonly renderedHtml?: RenderedCaseStudyHtml;
}

export class GetAdminProjectUseCase {
  constructor(private readonly projectRepository: ProjectRepository) {}

  async execute(input: {
    readonly id: string;
    readonly renderHtml?: boolean;
  }): Promise<GetAdminProjectResult> {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new AppError('NOT_FOUND', 'Projeto não encontrado.');
    }

    const project = await this.projectRepository.findById(id);
    if (project === null) {
      throw new AppError('NOT_FOUND', 'Projeto não encontrado.');
    }

    if (input.renderHtml === true) {
      const renderedHtml = await renderCaseStudySections(project);
      return { project, renderedHtml };
    }

    return { project };
  }
}
