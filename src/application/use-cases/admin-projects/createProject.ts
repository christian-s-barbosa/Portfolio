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
import { createProjectSchema } from '@/domain/project/projectSchemas';
import type { ImageAsset, Project } from '@/domain/project/projectTypes';
import { normalizeSlug } from '@/domain/project/slug';
import type { StagedUpload } from '@/domain/upload/uploadTypes';

export class CreateProjectUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository,
    private readonly stagedUploadRepository: StagedUploadRepository,
    private readonly mediaStorage: MediaStoragePort,
    private readonly cacheInvalidator: CacheInvalidatorPort,
    private readonly clock: ClockPort,
    private readonly idGenerator: IdGeneratorPort,
    private readonly logger: LoggerPort,
  ) {}

  async execute(payload: unknown): Promise<{ readonly project: Project }> {
    const parsed = createProjectSchema.safeParse(payload);
    if (!parsed.success) {
      throw new AppError('VALIDATION_ERROR', 'Dados inválidos para criar projeto.', {
        fieldErrors: mapZodIssuesToFieldErrors(parsed.error.issues),
      });
    }

    const input = parsed.data;
    const nowIso = this.clock.now().toISOString();
    const nowEpochSec = this.clock.nowEpochSec();
    const coverInput = input.coverImage ?? null;

    // Pré-valida regras locais antes de consultar DynamoDB (economiza RCU em payloads inválidos)
    const provisionalSlug = input.slug ?? normalizeSlug(input.title);
    validateProjectForSave({
      title: input.title,
      slug: provisionalSlug,
      summary: input.summary,
      areas: input.areas,
      tags: input.tags,
      contextProblem: input.contextProblem,
      solution: input.solution,
      resultsMetrics: input.resultsMetrics,
      coverImage: coverInput,
      gallery: input.gallery,
      status: input.status,
    });

    // Resolve slug: se explícito e ocupado -> 409; se omitido -> desambigua automaticamente
    let resolvedSlug: string;
    if (input.slug !== undefined) {
      const available = await this.projectRepository.isSlugAvailable(input.slug);
      if (!available) {
        const suggestedSlug = await findAvailableSlugSuggestion(
          this.projectRepository,
          input.slug,
        );
        throw new AppError('SLUG_CONFLICT', 'Este slug já está em uso por outro projeto.', {
          details: { suggestedSlug },
        });
      }
      resolvedSlug = input.slug;
    } else {
      const baseAvailable = await this.projectRepository.isSlugAvailable(provisionalSlug);
      resolvedSlug = baseAvailable
        ? provisionalSlug
        : await findAvailableSlugSuggestion(this.projectRepository, provisionalSlug);
    }

    const existingIndex = buildExistingMediaIndex(undefined);
    const stagedMap = await prevalidateMediaInputs({
      coverImage: coverInput,
      gallery: input.gallery,
      existingIndex,
      stagedUploadRepository: this.stagedUploadRepository,
      nowEpochSec,
    });

    const projectId = this.idGenerator.ulid();
    const promotedKeys: string[] = [];
    const consumedStaged: StagedUpload[] = [];

    let project: Project;

    // Bloco único de rollback compensatório cobrindo promoções R2 e TransactWriteItems
    try {
      const promotedCover: ImageAsset | undefined =
        coverInput !== null
          ? await resolveAndPromoteMediaItem({
              projectId,
              item: coverInput,
              existingIndex,
              stagedMap,
              mediaStorage: this.mediaStorage,
              idGenerator: this.idGenerator,
              promotedKeys,
              consumedStaged,
            })
          : undefined;

      const promotedGallery: ImageAsset[] = [];
      for (const galleryItem of input.gallery) {
        promotedGallery.push(
          await resolveAndPromoteMediaItem({
            projectId,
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

      project = {
        id: projectId,
        slug: resolvedSlug,
        title: input.title,
        summary: input.summary,
        areas: input.areas,
        tags: input.tags,
        contextProblem: input.contextProblem,
        solution: input.solution,
        resultsMetrics: input.resultsMetrics,
        ...(promotedCover !== undefined ? { coverImage: promotedCover } : {}),
        gallery: promotedGallery,
        ...(input.projectDate !== undefined ? { projectDate: input.projectDate } : {}),
        ...(input.repoUrl !== undefined ? { repoUrl: input.repoUrl } : {}),
        ...(input.demoUrl !== undefined ? { demoUrl: input.demoUrl } : {}),
        featured: input.featured,
        status: input.status,
        ...(input.status === 'published' ? { publishedAt: nowIso } : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await this.projectRepository.createWithSlugLock(project);
    } catch (error: unknown) {
      await rollbackPromotedMediaBestEffort(
        promotedKeys,
        this.mediaStorage,
        this.logger,
        projectId,
      );

      if (isAppError(error) && error.code === 'SLUG_CONFLICT') {
        const suggestedSlug = await findAvailableSlugSuggestion(
          this.projectRepository,
          resolvedSlug,
        );
        throw new AppError('SLUG_CONFLICT', 'Este slug já está em uso por outro projeto.', {
          details: { suggestedSlug },
          cause: error,
        });
      }

      throw error;
    }

    await cleanupConsumedStagedBestEffort(
      consumedStaged,
      this.mediaStorage,
      this.stagedUploadRepository,
      this.logger,
    );

    if (project.status === 'published') {
      await this.cacheInvalidator.invalidateBestEffort(PUBLIC_PROJECT_INVALIDATION_PATHS);
    }

    return { project };
  }
}
