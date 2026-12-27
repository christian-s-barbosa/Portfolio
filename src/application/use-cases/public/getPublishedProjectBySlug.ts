import type { ProjectRepository } from '@/application/ports/projectRepository';
import { renderCaseStudySections } from '@/domain/content/markdown';
import { AppError } from '@/domain/errors/appError';
import type { Project, RenderedCaseStudyHtml } from '@/domain/project/projectTypes';
import { isValidSlug } from '@/domain/project/slug';

export interface PublishedProjectDetailResult {
  readonly project: Project;
  readonly renderedHtml: RenderedCaseStudyHtml;
}

export class GetPublishedProjectBySlugUseCase {
  constructor(private readonly projectRepository: ProjectRepository) {}

  async execute(input: { readonly slug: string }): Promise<PublishedProjectDetailResult> {
    const slug = input.slug.trim();
    if (!isValidSlug(slug)) {
      throw new AppError('NOT_FOUND', 'Projeto não encontrado.');
    }

    const project = await this.projectRepository.findBySlug(slug);
    if (project === null || project.status !== 'published') {
      throw new AppError('NOT_FOUND', 'Projeto não encontrado.');
    }

    const renderedHtml = await renderCaseStudySections(project);
    return { project, renderedHtml };
  }
}
