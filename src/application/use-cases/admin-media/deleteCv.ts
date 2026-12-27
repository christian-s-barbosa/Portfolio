import type { CacheInvalidatorPort } from '@/application/ports/cacheInvalidatorPort';
import type { CvRepository } from '@/application/ports/cvRepository';
import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { LoggerPort } from '@/application/ports/systemPorts';

export class DeleteCvUseCase {
  constructor(
    private readonly cvRepository: CvRepository,
    private readonly mediaStorage: MediaStoragePort,
    private readonly cacheInvalidator: CacheInvalidatorPort,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Idempotente: retorna normalmente mesmo se não houver CV ativo.
   */
  async execute(): Promise<void> {
    const current = await this.cvRepository.getCurrent();
    if (current === null) {
      return;
    }

    await this.cvRepository.deleteCurrent();

    try {
      await this.mediaStorage.deleteFromPublicMedia([current.key]);
    } catch (err: unknown) {
      this.logger.warn('cv.delete.media_cleanup_failed', {
        key: current.key,
        errorName: err instanceof Error ? err.name : 'UnknownError',
      });
    }

    await this.cacheInvalidator.invalidateBestEffort(['/']);
  }
}
