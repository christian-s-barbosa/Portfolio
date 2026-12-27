import type { CacheInvalidatorPort } from '@/application/ports/cacheInvalidatorPort';
import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { ProjectRepository } from '@/application/ports/projectRepository';
import type { StagedUploadRepository } from '@/application/ports/stagedUploadRepository';
import type {
  ClockPort,
  IdGeneratorPort,
  LoggerPort,
} from '@/application/ports/systemPorts';
import {
  buildExistingMediaIndex,
  cleanupConsumedStagedBestEffort,
  findAvailableSlugSuggestion,
  mapZodIssuesToFieldErrors,
  prevalidateMediaInputs,
  PUBLIC_PROJECT_INVALIDATION_PATHS,
  resolveAndPromoteMediaItem,
  rollbackPromotedMediaBestEffort,
} from '@/application/use-cases/admin-projects/projectMediaHelper';
import { AppError, isAppError } from '@/domain/errors/appError';
import { validateProjectForSave } from '@/domain/project/projectRules';
import { updateProjectSchema } from '@/domain/project/projectSchemas';
import type {
  ImageAsset,
  Project,
  ProjectMediaInput,
} from '@/domain/project/projectTypes';
import type { StagedUpload } from '@/domain/upload/uploadTypes';

function collectMediaKeys(project: Pick<Project, 'coverImage' | 'gallery'>): Set<string> {
  const keys = new Set<string>();
  if (project.coverImage !== undefined) {
    keys.add(project.coverImage.key);
  }
  for (const item of project.gallery) {
    keys.add(item.key);
  }
  return keys;
}

export class UpdateProjectUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository,
    private readonly stagedUploadRepository: StagedUploadRepository,
    private readonly mediaStorage: MediaStoragePort,
    private readonly cacheInvalidator: CacheInvalidatorPort,
    private readonly clock: ClockPort,
    private readonly idGenerator: IdGeneratorPort,
    private readonly logger: LoggerPort,
  ) {}

  async execute(inputCommand: {
    readonly id: string;
    readonly payload: unknown;
  }): Promise<{ readonly project: Project }> {
    const id = inputCommand.id.trim();
    if (id.length === 0) {
      throw new AppError('NOT_FOUND', 'Projeto não encontrado.');
    }

    const current = await this.projectRepository.findById(id);
    if (current === null) {
      throw new AppError('NOT_FOUND', 'Projeto não encontrado.');
    }

    const parsed = updateProjectSchema.safeParse(inputCommand.payload);
    if (!parsed.success) {
      throw new AppError('VALIDATION_ERROR', 'Dados inválidos para atualizar projeto.', {
        fieldErrors: mapZodIssuesToFieldErrors(parsed.error.issues),
      });
    }

    const input = parsed.data;
    const nowIso = this.clock.now().toISOString();
    const nowEpochSec = this.clock.nowEpochSec();

    validateProjectForSave(input, current);

    const nextSlug = input.slug ?? current.slug;
    if (nextSlug !== current.slug) {
      const available = await this.projectRepository.isSlugAvailable(nextSlug, current.id);
      if (!available) {
        const suggestedSlug = await findAvailableSlugSuggestion(
          this.projectRepository,
          nextSlug,
          current.id,
        );
        throw new AppError('SLUG_CONFLICT', 'Este slug já está em uso por outro projeto.', {
          details: { suggestedSlug },
        });
      }
    }

    // Resolve coverImage e gallery considerando semântica PATCH parcial
    const effectiveCoverInput: ProjectMediaInput | null =
      input.coverImage === undefined
        ? current.coverImage !== undefined
          ? { kind: 'existing', key: current.coverImage.key, alt: current.coverImage.alt }
          : null
        : input.coverImage;

    const effectiveGalleryInputs: readonly ProjectMediaInput[] =
      input.gallery !== undefined
        ? input.gallery
        : current.gallery.map((item) => ({
            kind: 'existing' as const,
            key: item.key,
            alt: item.alt,
          }));

    const existingIndex = buildExistingMediaIndex(current);
    const stagedMap = await prevalidateMediaInputs({
      coverImage: effectiveCoverInput,
      gallery: effectiveGalleryInputs,
      existingIndex,
      stagedUploadRepository: this.stagedUploadRepository,
      nowEpochSec,
    });

    const promotedKeys: string[] = [];
    const consumedStaged: StagedUpload[] = [];
    let nextProject: Project;

    // Bloco único de rollback compensatório cobrindo promoções R2 e TransactWriteItems
    try {
      const nextCover: ImageAsset | undefined =
        effectiveCoverInput !== null
          ? await resolveAndPromoteMediaItem({
              projectId: current.id,
              item: effectiveCoverInput,
              existingIndex,
              stagedMap,
              mediaStorage: this.mediaStorage,
              idGenerator: this.idGenerator,
              promotedKeys,
              consumedStaged,
            })
          : undefined;

      const nextGallery: ImageAsset[] = [];
      for (const galleryItem of effectiveGalleryInputs) {
        nextGallery.push(
          await resolveAndPromoteMediaItem({
            projectId: current.id,
            item: galleryItem,
            existingIndex,
            stagedMap,
            mediaStorage: this.mediaStorage,
            idGenerator: this.idGenerator,
            promotedKeys,
            consumedStaged,
          }),
        );
      }

      const nextStatus = input.status ?? current.status;
      const nextPublishedAt =
        current.publishedAt ?? (nextStatus === 'published' ? nowIso : undefined);

      const nextProjectDate =
        input.projectDate === undefined
          ? current.projectDate
          : input.projectDate === null
            ? undefined
            : input.projectDate;

      const nextRepoUrl =
        input.repoUrl === undefined
          ? current.repoUrl
          : input.repoUrl === null
            ? undefined
            : input.repoUrl;

      const nextDemoUrl =
        input.demoUrl === undefined
          ? current.demoUrl
          : input.demoUrl === null
            ? undefined
            : input.demoUrl;

      nextProject = {
        id: current.id,
        slug: nextSlug,
        title: input.title ?? current.title,
        summary: input.summary ?? current.summary,
        areas: input.areas ?? current.areas,
        tags: input.tags ?? current.tags,
        contextProblem: input.contextProblem ?? current.contextProblem,
        solution: input.solution ?? current.solution,
        resultsMetrics: input.resultsMetrics ?? current.resultsMetrics,
        ...(nextCover !== undefined ? { coverImage: nextCover } : {}),
        gallery: nextGallery,
        ...(nextProjectDate !== undefined ? { projectDate: nextProjectDate } : {}),
        ...(nextRepoUrl !== undefined ? { repoUrl: nextRepoUrl } : {}),
        ...(nextDemoUrl !== undefined ? { demoUrl: nextDemoUrl } : {}),
        featured: input.featured ?? current.featured,
        status: nextStatus,
        ...(nextPublishedAt !== undefined ? { publishedAt: nextPublishedAt } : {}),
        createdAt: current.createdAt,
        updatedAt: nowIso,
      };

      await this.projectRepository.updateWithOptionalSlugRename(nextProject, current.slug);
    } catch (error: unknown) {
      await rollbackPromotedMediaBestEffort(
        promotedKeys,
        this.mediaStorage,
        this.logger,
        current.id,
      );

      if (isAppError(error) && error.code === 'SLUG_CONFLICT') {
        const suggestedSlug = await findAvailableSlugSuggestion(
          this.projectRepository,
          nextSlug,
          current.id,
        );
        throw new AppError('SLUG_CONFLICT', 'Este slug já está em uso por outro projeto.', {
          details: { suggestedSlug },
          cause: error,
        });
      }

      throw error;
    }

    // Limpeza por diff das mídias antigas removidas/substituídas (somente após commit no banco)
    const oldKeys = collectMediaKeys(current);
    const nextKeys = collectMediaKeys(nextProject);
    const obsoleteKeys = [...oldKeys].filter((key) => !nextKeys.has(key));
    if (obsoleteKeys.length > 0) {
      try {
        await this.mediaStorage.deleteFromPublicMedia(obsoleteKeys);
      } catch (err: unknown) {
        this.logger.warn('project.media.obsolete_cleanup_failed', {
          projectId: current.id,
          keyCount: obsoleteKeys.length,
          errorName: err instanceof Error ? err.name : 'UnknownError',
        });
      }
    }

    await cleanupConsumedStagedBestEffort(
      consumedStaged,
      this.mediaStorage,
      this.stagedUploadRepository,
      this.logger,
    );

    if (current.status === 'published' || nextProject.status === 'published') {
      await this.cacheInvalidator.invalidateBestEffort(PUBLIC_PROJECT_INVALIDATION_PATHS);
    }

    return { project: nextProject };
  }
}
