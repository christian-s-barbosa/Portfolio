import type { CacheInvalidatorPort } from '@/application/ports/cacheInvalidatorPort';
import type { CvRepository } from '@/application/ports/cvRepository';
import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { StagedUploadRepository } from '@/application/ports/stagedUploadRepository';
import type {
  ClockPort,
  IdGeneratorPort,
  LoggerPort,
} from '@/application/ports/systemPorts';
import { IMMUTABLE_MEDIA_CACHE_CONTROL } from '@/application/use-cases/admin-projects/projectMediaHelper';
import { sanitizeCvFileName, type CvRecord } from '@/domain/cv/cvTypes';
import { AppError } from '@/domain/errors/appError';
import { detectVerifiedMedia } from '@/domain/upload/magicBytes';
import {
  confirmUploadSchema,
  getMaxUploadBytesForPurpose,
} from '@/domain/upload/uploadSchemas';
import {
  MAGIC_BYTES_PREFIX_LENGTH,
  PRESIGNED_PREVIEW_GET_EXPIRES_SEC,
  STAGED_UPLOAD_TTL_SEC,
  type ConfirmedCvResult,
  type ConfirmedProjectMediaResult,
} from '@/domain/upload/uploadTypes';

export class ConfirmUploadUseCase {
  constructor(
    private readonly mediaStorage: MediaStoragePort,
    private readonly stagedUploadRepository: StagedUploadRepository,
    private readonly cvRepository: CvRepository,
    private readonly cacheInvalidator: CacheInvalidatorPort,
    private readonly clock: ClockPort,
    private readonly idGenerator: IdGeneratorPort,
    private readonly logger: LoggerPort,
  ) {}

  async execute(
    payload: unknown,
  ): Promise<ConfirmedCvResult | ConfirmedProjectMediaResult> {
    const parsed = confirmUploadSchema.safeParse(payload);
    if (!parsed.success) {
      throw new AppError('BAD_REQUEST', 'Parâmetros de confirmação de upload inválidos.');
    }

    const { uploadId, purpose, originalFileName } = parsed.data;
    const tmpKey = `tmp/${uploadId}`;
    const maxBytes = getMaxUploadBytesForPurpose(purpose);

    const inspected = await this.mediaStorage.headAndReadPrefixFromStaging(
      tmpKey,
      MAGIC_BYTES_PREFIX_LENGTH,
    );

    if (inspected === null) {
      throw new AppError(
        'BAD_REQUEST',
        'Arquivo temporário não encontrado. Refaça o envio do arquivo.',
      );
    }

    if (inspected.sizeBytes === 0) {
      await this.deleteStagingKeyBestEffort(tmpKey);
      throw new AppError(
        'UNSUPPORTED_MEDIA_TYPE',
        'Arquivo vazio não é permitido.',
      );
    }

    if (inspected.sizeBytes > maxBytes) {
      await this.deleteStagingKeyBestEffort(tmpKey);
      throw new AppError(
        'PAYLOAD_TOO_LARGE',
        `O arquivo excede o tamanho máximo permitido (${Math.round(maxBytes / 1_048_576)} MB).`,
        { details: { maxBytes } },
      );
    }

    const verified = detectVerifiedMedia(inspected.prefix, purpose);
    if (verified === null) {
      await this.deleteStagingKeyBestEffort(tmpKey);
      throw new AppError(
        'UNSUPPORTED_MEDIA_TYPE',
        purpose === 'cv'
          ? 'Formato inválido: envie um arquivo PDF válido.'
          : 'Formato inválido: envie apenas imagens JPEG, PNG, WebP ou AVIF (SVG não permitido).',
      );
    }

    const nowIso = this.clock.now().toISOString();
    const nowEpochSec = this.clock.nowEpochSec();

    if (purpose === 'cv' && verified.mimeType === 'application/pdf') {
      const previousCv = await this.cvRepository.getCurrent();
      const targetKey = `cv/${this.idGenerator.uuid()}.pdf`;

      const { publicUrl } = await this.mediaStorage.promoteStagingToPublicMedia({
        sourceBucket: 'staging',
        sourceKey: tmpKey,
        targetKey,
        contentType: 'application/pdf',
        cacheControl: IMMUTABLE_MEDIA_CACHE_CONTROL,
      });

      const cvRecord: CvRecord = {
        key: targetKey,
        url: publicUrl,
        fileName: sanitizeCvFileName(originalFileName),
        sizeBytes: inspected.sizeBytes,
        updatedAt: nowIso,
      };

      try {
        await this.cvRepository.saveCurrent(cvRecord);
      } catch (error: unknown) {
        try {
          await this.mediaStorage.deleteFromPublicMedia([targetKey]);
        } catch (rollbackErr: unknown) {
          this.logger.error('cv.confirm.rollback_failed', {
            targetKey,
            errorName: rollbackErr instanceof Error ? rollbackErr.name : 'UnknownError',
          });
        }
        throw error;
      }

      await this.deleteStagingKeyBestEffort(tmpKey);

      if (previousCv !== null && previousCv.key !== targetKey) {
        try {
          await this.mediaStorage.deleteFromPublicMedia([previousCv.key]);
        } catch (err: unknown) {
          this.logger.warn('cv.confirm.previous_cleanup_failed', {
            previousKey: previousCv.key,
            errorName: err instanceof Error ? err.name : 'UnknownError',
          });
        }
      }

      await this.cacheInvalidator.invalidateBestEffort(['/']);

      return { kind: 'cv', cv: cvRecord };
    }

    if (purpose === 'cv' || verified.mimeType === 'application/pdf') {
      await this.deleteStagingKeyBestEffort(tmpKey);
      throw new AppError('UNSUPPORTED_MEDIA_TYPE', 'Tipo de mídia incompatível com a finalidade.');
    }

    const verifiedKey = `verified/${uploadId}.${verified.extension}`;
    await this.mediaStorage.promoteTmpToVerifiedStaging(
      tmpKey,
      verifiedKey,
      verified.mimeType,
    );

    try {
      await this.stagedUploadRepository.save({
        uploadId,
        purpose,
        stagingKey: verifiedKey,
        mimeType: verified.mimeType,
        sizeBytes: inspected.sizeBytes,
        createdAt: nowIso,
        expiresAt: nowEpochSec + STAGED_UPLOAD_TTL_SEC,
      });
    } catch (error: unknown) {
      await this.deleteStagingKeyBestEffort(verifiedKey);
      throw error;
    }

    await this.deleteStagingKeyBestEffort(tmpKey);

    const previewUrl = await this.mediaStorage.createStagingPresignedGet(
      verifiedKey,
      PRESIGNED_PREVIEW_GET_EXPIRES_SEC,
    );

    return {
      kind: 'project-media',
      uploadId,
      purpose,
      previewUrl,
      mimeType: verified.mimeType,
      sizeBytes: inspected.sizeBytes,
    };
  }

  private async deleteStagingKeyBestEffort(key: string): Promise<void> {
    try {
      await this.mediaStorage.deleteFromStaging([key]);
    } catch (err: unknown) {
      this.logger.warn('upload.staging_cleanup_failed', {
        key,
        errorName: err instanceof Error ? err.name : 'UnknownError',
      });
    }
  }
}
