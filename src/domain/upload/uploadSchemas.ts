import { z } from 'zod';
import { MAX_CV_BYTES } from '@/domain/cv/cvTypes';
import { MAX_IMAGE_BYTES } from '@/domain/project/projectTypes';
import { UPLOAD_PURPOSES, type UploadPurpose } from '@/domain/upload/uploadTypes';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const uploadPurposeSchema = z.enum(UPLOAD_PURPOSES);

export function getMaxUploadBytesForPurpose(purpose: UploadPurpose): number {
  return purpose === 'cv' ? MAX_CV_BYTES : MAX_IMAGE_BYTES;
}

export const presignUploadSchema = z.object({
  purpose: uploadPurposeSchema,
  contentLength: z
    .number()
    .int('Tamanho do arquivo deve ser um número inteiro de bytes.')
    .positive('Arquivo vazio não é permitido.'),
});

export const confirmUploadSchema = z.object({
  uploadId: z
    .string()
    .trim()
    .toLowerCase()
    .regex(UUID_V4_REGEX, 'uploadId deve ser um UUIDv4 estrito.'),
  purpose: uploadPurposeSchema,
  originalFileName: z.string().trim().max(255).optional(),
});

export type PresignUploadInput = z.infer<typeof presignUploadSchema>;
export type ConfirmUploadInput = z.infer<typeof confirmUploadSchema>;
