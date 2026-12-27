import type { CvRepository } from '@/application/ports/cvRepository';
import type { CvRecord } from '@/domain/cv/cvTypes';

export class GetAdminCvUseCase {
  constructor(private readonly cvRepository: CvRepository) {}

  async execute(): Promise<CvRecord | null> {
    return this.cvRepository.getCurrent();
  }
}
