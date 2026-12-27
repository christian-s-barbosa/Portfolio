import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { IdGeneratorPort } from '@/application/ports/systemPorts';
import { AppError } from '@/domain/errors/appError';
import {
  getMaxUploadBytesForPurpose,
  presignUploadSchema,
} from '@/domain/upload/uploadSchemas';
import { PRESIGNED_PUT_EXPIRES_SEC } from '@/domain/upload/uploadTypes';

export interface PresignUploadResult {
  readonly uploadId: string;
  readonly uploadUrl: string;
  readonly requiredHeaders: Readonly<Record<string, string>>;
  readonly expiresInSec: number;
}

export class PresignUploadUseCase {
  constructor(
    private readonly mediaStorage: MediaStoragePort,
    private readonly idGenerator: IdGeneratorPort,
  ) {}

  async execute(payload: unknown): Promise<PresignUploadResult> {
    const parsed = presignUploadSchema.safeParse(payload);
    if (!parsed.success) {
      throw new AppError('VALIDATION_ERROR', 'Parâmetros de upload inválidos.', {
        fieldErrors: {
          upload: parsed.error.issues.map((i) => i.message),
        },
      });
    }

    const { purpose, contentLength } = parsed.data;
    const maxBytes = getMaxUploadBytesForPurpose(purpose);
    if (contentLength > maxBytes) {
      throw new AppError(
        'PAYLOAD_TOO_LARGE',
        `O arquivo excede o tamanho máximo permitido (${Math.round(maxBytes / 1_048_576)} MB).`,
        { details: { maxBytes } },
      );
    }

    const uploadId = this.idGenerator.uuid();
    const tmpKey = `tmp/${uploadId}`;

    const { uploadUrl, requiredHeaders } =
      await this.mediaStorage.createStagingPresignedPut({
        tmpKey,
        contentLength,
        expiresInSec: PRESIGNED_PUT_EXPIRES_SEC,
      });

    return {
      uploadId,
      uploadUrl,
      requiredHeaders,
      expiresInSec: PRESIGNED_PUT_EXPIRES_SEC,
    };
  }
}
