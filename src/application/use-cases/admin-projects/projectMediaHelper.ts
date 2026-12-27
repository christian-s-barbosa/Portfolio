import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { ProjectRepository } from '@/application/ports/projectRepository';
import type { StagedUploadRepository } from '@/application/ports/stagedUploadRepository';
import type { IdGeneratorPort, LoggerPort } from '@/application/ports/systemPorts';
import { AppError } from '@/domain/errors/appError';
import type {
  ImageAsset,
  Project,
  ProjectMediaInput,
} from '@/domain/project/projectTypes';
import { generateUniqueSuggestion } from '@/domain/project/slug';
import type { StagedUpload } from '@/domain/upload/uploadTypes';

export const IMMUTABLE_MEDIA_CACHE_CONTROL = 'public, max-age=31536000, immutable';
export const PUBLIC_PROJECT_INVALIDATION_PATHS = ['/', '/projetos*', '/sitemap.xml'] as const;

const MIME_TO_EXTENSION: Readonly<Record<ImageAsset['mimeType'], string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

export function mapZodIssuesToFieldErrors(
  issues: readonly { readonly path: readonly PropertyKey[]; readonly message: string }[],
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join('.') || 'payload';
    const list = fieldErrors[key];
    if (list === undefined) {
      fieldErrors[key] = [issue.message];
    } else {
      list.push(issue.message);
    }
  }
  return fieldErrors;
}

export async function findAvailableSlugSuggestion(
  projectRepository: ProjectRepository,
  baseSlug: string,
  excludeProjectId?: string,
): Promise<string> {
  for (let suffix = 2; suffix <= 50; suffix += 1) {
    const candidate = generateUniqueSuggestion(baseSlug, suffix);
    const available = await projectRepository.isSlugAvailable(candidate, excludeProjectId);
    if (available) {
      return candidate;
    }
  }
  return generateUniqueSuggestion(baseSlug, Math.floor(100 + Math.random() * 899));
}

export function buildExistingMediaIndex(
  project?: Project,
): ReadonlyMap<string, ImageAsset> {
  const index = new Map<string, ImageAsset>();
  if (project === undefined) {
    return index;
  }
  if (project.coverImage !== undefined) {
    index.set(project.coverImage.key, project.coverImage);
  }
  for (const item of project.gallery) {
    index.set(item.key, item);
  }
  return index;
}

export async function prevalidateMediaInputs(params: {
  readonly coverImage: ProjectMediaInput | null;
  readonly gallery: readonly ProjectMediaInput[];
  readonly existingIndex: ReadonlyMap<string, ImageAsset>;
  readonly stagedUploadRepository: StagedUploadRepository;
  readonly nowEpochSec: number;
}): Promise<ReadonlyMap<string, StagedUpload>> {
  const stagedMap = new Map<string, StagedUpload>();
  const allInputs: ProjectMediaInput[] = [];

  if (params.coverImage !== null) {
    allInputs.push(params.coverImage);
  }
  allInputs.push(...params.gallery);

  for (const media of allInputs) {
    if (media.kind === 'existing') {
      if (!params.existingIndex.has(media.key)) {
        throw new AppError(
          'BAD_REQUEST',
          'Referência de mídia existente não pertence a este projeto.',
        );
      }
    } else {
      const staged = await params.stagedUploadRepository.findActiveById(
        media.uploadId,
        params.nowEpochSec,
      );
      if (staged === null) {
        throw new AppError(
          'BAD_REQUEST',
          'Upload de mídia não encontrado ou expirado. Envie o arquivo novamente.',
        );
      }
      if (staged.purpose !== 'cover' && staged.purpose !== 'gallery') {
        throw new AppError('BAD_REQUEST', 'Finalidade do upload incompatível com projeto.');
      }
      stagedMap.set(media.uploadId, staged);
    }
  }

  return stagedMap;
}

export async function resolveAndPromoteMediaItem(params: {
  readonly projectId: string;
  readonly item: ProjectMediaInput;
  readonly existingIndex: ReadonlyMap<string, ImageAsset>;
  readonly stagedMap: ReadonlyMap<string, StagedUpload>;
  readonly mediaStorage: MediaStoragePort;
  readonly idGenerator: IdGeneratorPort;
  readonly promotedKeys: string[];
  readonly consumedStaged: StagedUpload[];
}): Promise<ImageAsset> {
  if (params.item.kind === 'existing') {
    const existing = params.existingIndex.get(params.item.key);
    if (existing === undefined) {
      throw new AppError(
        'BAD_REQUEST',
        'Referência de mídia existente não pertence a este projeto.',
      );
    }
    return {
      ...existing,
      alt: params.item.alt.trim(),
    };
  }

  const staged = params.stagedMap.get(params.item.uploadId);
  if (staged === undefined) {
    throw new AppError(
      'BAD_REQUEST',
      'Upload de mídia não encontrado ou expirado. Envie o arquivo novamente.',
    );
  }

  const ext = MIME_TO_EXTENSION[staged.mimeType];
  const targetKey = `projects/${params.projectId}/${params.idGenerator.uuid()}.${ext}`;
  const { publicUrl } = await params.mediaStorage.promoteStagingToPublicMedia({
    sourceBucket: 'staging',
    sourceKey: staged.stagingKey,
    targetKey,
    contentType: staged.mimeType,
    cacheControl: IMMUTABLE_MEDIA_CACHE_CONTROL,
  });

  params.promotedKeys.push(targetKey);
  params.consumedStaged.push(staged);

  return {
    key: targetKey,
    url: publicUrl,
    alt: params.item.alt.trim(),
    mimeType: staged.mimeType,
    sizeBytes: staged.sizeBytes,
  };
}

export async function rollbackPromotedMediaBestEffort(
  promotedKeys: readonly string[],
  mediaStorage: MediaStoragePort,
  logger: LoggerPort,
  projectId: string,
): Promise<void> {
  if (promotedKeys.length === 0) {
    return;
  }
  try {
    await mediaStorage.deleteFromPublicMedia(promotedKeys);
  } catch (err: unknown) {
    logger.error('project.media.rollback_failed', {
      projectId,
      keyCount: promotedKeys.length,
      errorName: err instanceof Error ? err.name : 'UnknownError',
    });
  }
}

export async function cleanupConsumedStagedBestEffort(
  consumedStaged: readonly StagedUpload[],
  mediaStorage: MediaStoragePort,
  stagedUploadRepository: StagedUploadRepository,
  logger: LoggerPort,
): Promise<void> {
  if (consumedStaged.length === 0) {
    return;
  }

  try {
    await mediaStorage.deleteFromStaging(consumedStaged.map((s) => s.stagingKey));
  } catch (err: unknown) {
    logger.warn('project.staging.media_cleanup_failed', {
      keyCount: consumedStaged.length,
      errorName: err instanceof Error ? err.name : 'UnknownError',
    });
  }

  await Promise.all(
    consumedStaged.map(async (staged) => {
      try {
        await stagedUploadRepository.deleteById(staged.uploadId);
      } catch (err: unknown) {
        logger.warn('project.staging.record_cleanup_failed', {
          uploadId: staged.uploadId,
          errorName: err instanceof Error ? err.name : 'UnknownError',
        });
      }
    }),
  );
}
