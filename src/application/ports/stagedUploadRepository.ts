import type { StagedUpload } from '@/domain/upload/uploadTypes';

export interface StagedUploadRepository {
  save(upload: StagedUpload): Promise<void>;
  findActiveById(uploadId: string, nowEpochSec: number): Promise<StagedUpload | null>;
  deleteById(uploadId: string): Promise<void>;
}
