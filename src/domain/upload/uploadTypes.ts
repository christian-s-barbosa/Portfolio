import { MAX_CV_BYTES, type CvRecord } from '@/domain/cv/cvTypes';
import { MAX_IMAGE_BYTES, type AllowedImageMime } from '@/domain/project/projectTypes';

export { MAX_CV_BYTES, MAX_IMAGE_BYTES };

export const UPLOAD_PURPOSES = ['cover', 'gallery', 'cv'] as const;
export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];

export const STAGED_UPLOAD_TTL_SEC = 24 * 60 * 60; // 24h
export const PRESIGNED_PUT_EXPIRES_SEC = 5 * 60; // 5 min
export const PRESIGNED_PREVIEW_GET_EXPIRES_SEC = 15 * 60; // 15 min
export const MAGIC_BYTES_PREFIX_LENGTH = 4096;

export interface StagedUpload {
  readonly uploadId: string;
  readonly purpose: 'cover' | 'gallery';
  readonly stagingKey: string;
  readonly mimeType: AllowedImageMime;
  readonly sizeBytes: number;
  readonly createdAt: string;
  readonly expiresAt: number;
}

export type VerifiedMediaKind =
  | { readonly mimeType: AllowedImageMime; readonly extension: 'jpg' | 'png' | 'webp' | 'avif' }
  | { readonly mimeType: 'application/pdf'; readonly extension: 'pdf' };

export interface ConfirmedCvResult {
  readonly kind: 'cv';
  readonly cv: CvRecord;
}

export interface ConfirmedProjectMediaResult {
  readonly kind: 'project-media';
  readonly uploadId: string;
  readonly purpose: 'cover' | 'gallery';
  readonly previewUrl: string;
  readonly mimeType: AllowedImageMime;
  readonly sizeBytes: number;
}
