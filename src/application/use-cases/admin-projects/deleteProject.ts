import type { CacheInvalidatorPort } from '@/application/ports/cacheInvalidatorPort';
import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { ProjectRepository } from '@/application/ports/projectRepository';
import type { LoggerPort } from '@/application/ports/systemPorts';
import { PUBLIC_PROJECT_INVALIDATION_PATHS } from '@/application/use-cases/admin-projects/projectMediaHelper';
import { AppError } from '@/domain/errors/appError';

export class DeleteProjectUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository,
    private readonly mediaStorage: MediaStoragePort,
    private readonly cacheInvalidator: CacheInvalidatorPort,
    private readonly logger: LoggerPort,
  ) {}

  async execute(input: { readonly id: string }): Promise<void> {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new AppError('NOT_FOUND', 'Projeto não encontrado.');
    }

    const project = await this.projectRepository.findById(id);
    if (project === null) {
      throw new AppError('NOT_FOUND', 'Projeto não encontrado.');
    }

    await this.projectRepository.deleteWithSlugLock(project.id, project.slug);

    // Remoção best-effort das mídias associadas no R2 (RB-10; não retorna falso 503 após delete no banco)
    const keysToDelete: string[] = [];
    if (project.coverImage !== undefined) {
      keysToDelete.push(project.coverImage.key);
    }
    for (const img of project.gallery) {
      keysToDelete.push(img.key);
    }

    if (keysToDelete.length > 0) {
      try {
        await this.mediaStorage.deleteFromPublicMedia(keysToDelete);
      } catch (err: unknown) {
        this.logger.warn('project.delete.media_cleanup_failed', {
          projectId: project.id,
          keyCount: keysToDelete.length,
          errorName: err instanceof Error ? err.name : 'UnknownError',
        });
      }
    }

    if (project.status === 'published') {
      await this.cacheInvalidator.invalidateBestEffort(PUBLIC_PROJECT_INVALIDATION_PATHS);
    }
  }
}
