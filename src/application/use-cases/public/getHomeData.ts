import type { CvRepository } from '@/application/ports/cvRepository';
import type { ProjectRepository } from '@/application/ports/projectRepository';
import {
  STATIC_PROFILE_CONTENT,
  type StaticProfileContent,
} from '@/domain/content/profileContent';
import type { CvRecord } from '@/domain/cv/cvTypes';
import { selectHomeProjects } from '@/domain/project/projectRules';
import type { ProjectSummary } from '@/domain/project/projectTypes';

export interface HomeDataResult {
  readonly profile: StaticProfileContent;
  readonly featuredProjects: readonly ProjectSummary[];
  readonly totalPublished: number;
  readonly cv: CvRecord | null;
}

export class GetHomeDataUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository,
    private readonly cvRepository: CvRepository,
  ) {}

  async execute(): Promise<HomeDataResult> {
    const [published, cv] = await Promise.all([
      this.projectRepository.listSummariesByStatus('published'),
      this.cvRepository.getCurrent(),
    ]);

    const featuredProjects = selectHomeProjects(published);

    return {
      profile: STATIC_PROFILE_CONTENT,
      featuredProjects,
      totalPublished: published.length,
      cv,
    };
  }
}
