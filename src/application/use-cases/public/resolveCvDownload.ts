import type { CvRepository } from '@/application/ports/cvRepository';
import { AppError } from '@/domain/errors/appError';

export class ResolveCvDownloadUseCase {
  constructor(private readonly cvRepository: CvRepository) {}

  async execute(): Promise<{ readonly redirectUrl: string }> {
    const cv = await this.cvRepository.getCurrent();
    if (cv === null) {
      throw new AppError('NOT_FOUND', 'Currículo não disponível no momento.');
    }
    return { redirectUrl: cv.url };
  }
}
