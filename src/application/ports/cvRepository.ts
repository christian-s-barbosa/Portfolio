import type { CvRecord } from '@/domain/cv/cvTypes';

export interface CvRepository {
  getCurrent(): Promise<CvRecord | null>;
  saveCurrent(record: CvRecord): Promise<void>;
  deleteCurrent(): Promise<void>;
}
