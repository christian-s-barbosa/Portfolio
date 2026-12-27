import { describe, expect, it, vi } from 'vitest';
import type { CacheInvalidatorPort } from '@/application/ports/cacheInvalidatorPort';
import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { ProjectRepository } from '@/application/ports/projectRepository';
import type { StagedUploadRepository } from '@/application/ports/stagedUploadRepository';
import type { ClockPort, IdGeneratorPort, LoggerPort } from '@/application/ports/systemPorts';
import { CreateProjectUseCase } from '@/application/use-cases/admin-projects/createProject';
import { DeleteProjectUseCase } from '@/application/use-cases/admin-projects/deleteProject';
import { UpdateProjectUseCase } from '@/application/use-cases/admin-projects/updateProject';
import { AppError } from '@/domain/errors/appError';
import type { Project } from '@/domain/project/projectTypes';

const UUID_1 = '550e8400-e29b-41d4-a716-446655440001';
const UUID_2 = '550e8400-e29b-41d4-a716-446655440002';

const CLOCK: ClockPort = {
  now: () => new Date('2026-06-15T12:00:00.000Z'),
  nowEpochSec: () => Math.floor(Date.parse('2026-06-15T12:00:00.000Z') / 1000),
};

function makeProjectDeps() {
  let uuidCounter = 0;
  const idGenerator: IdGeneratorPort = {
    ulid: () => '01J00000000000000000000099',
    uuid: () => {
      uuidCounter += 1;
      return `550e8400-e29b-41d4-a716-4466554400${String(uuidCounter).padStart(2, '0')}`;
    },
    randomOpaqueTokenHex: () => 'a'.repeat(64),
    sha256Hex: (v) => `sha256:${v}`,
    hmacSha256Hex: (v) => `hmac:${v}`,
  };

  const projectRepo: ProjectRepository = {
    listSummariesByStatus: vi.fn(async () => []),
    findById: vi.fn(async () => null),
    findBySlug: vi.fn(async () => null),
    isSlugAvailable: vi.fn(async () => true),
    getAllFullProjectsForBackup: vi.fn(async () => []),
    createWithSlugLock: vi.fn(async () => {}),
    updateWithOptionalSlugRename: vi.fn(async () => {}),
    deleteWithSlugLock: vi.fn(async () => {}),
  };

  const stagedRepo: StagedUploadRepository = {
    save: vi.fn(async () => {}),
    findActiveById: vi.fn(async (id: string) => ({
      uploadId: id,
      purpose: 'cover' as const,
      stagingKey: `verified/${id}.webp`,
      mimeType: 'image/webp' as const,
      sizeBytes: 50_000,
      createdAt: '2026-06-15T11:00:00.000Z',
      expiresAt: CLOCK.nowEpochSec() + 3600,
    })),
    deleteById: vi.fn(async () => {}),
  };

  const mediaStorage: MediaStoragePort = {
    createStagingPresignedPut: vi.fn(async () => ({ uploadUrl: '', requiredHeaders: {} })),
    headAndReadPrefixFromStaging: vi.fn(async () => null),
    promoteTmpToVerifiedStaging: vi.fn(async () => {}),
    createStagingPresignedGet: vi.fn(async () => ''),
    promoteStagingToPublicMedia: vi.fn(async ({ targetKey }) => ({
      publicUrl: `https://media.example.com/${targetKey}`,
    })),
    deleteFromStaging: vi.fn(async () => {}),
    deleteFromPublicMedia: vi.fn(async () => {}),
  };

  const cacheInvalidator: CacheInvalidatorPort = {
    invalidateBestEffort: vi.fn(async () => {}),
  };

  const logger: LoggerPort = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };

  return { projectRepo, stagedRepo, mediaStorage, cacheInvalidator, idGenerator, logger };
}

describe('CreateProjectUseCase, UpdateProjectUseCase e DeleteProjectUseCase', () => {
  it('CreateProjectUseCase executa rollback compensatório no R2 quando TransactWriteItems falha com SLUG_CONFLICT e devolve suggestedSlug', async () => {
    const d = makeProjectDeps();
    vi.mocked(d.projectRepo.createWithSlugLock).mockRejectedValueOnce(
      new AppError('SLUG_CONFLICT', 'Conflito'),
    );
    vi.mocked(d.projectRepo.isSlugAvailable)
      .mockResolvedValueOnce(true) // pré-check passou (corrida TOCTOU)
      .mockResolvedValueOnce(true); // sugestão -2 livre

    const uc = new CreateProjectUseCase(
      d.projectRepo,
      d.stagedRepo,
      d.mediaStorage,
      d.cacheInvalidator,
      CLOCK,
      d.idGenerator,
      d.logger,
    );

    await expect(
      uc.execute({
        title: 'Projeto Corrida',
        slug: 'projeto-corrida',
        status: 'draft',
        coverImage: { kind: 'staged', uploadId: UUID_1, alt: 'Capa' },
      }),
    ).rejects.toMatchObject({
      code: 'SLUG_CONFLICT',
      statusCode: 409,
      details: { suggestedSlug: 'projeto-corrida-2' },
    });

    // Rollback compensatório apagou a chave recém-promovida e manteve STAGED_UPLOAD intacto
    expect(d.mediaStorage.deleteFromPublicMedia).toHaveBeenCalledWith([
      'projects/01J00000000000000000000099/550e8400-e29b-41d4-a716-446655440001.webp',
    ]);
    expect(d.stagedRepo.deleteById).not.toHaveBeenCalled();
  });

  it('UpdateProjectUseCase bloqueia chave existing de outro projeto, remove mídia obsoleta por diff e invalida CDN ao ocultar (published -> draft)', async () => {
    const d = makeProjectDeps();
    const existingProject: Project = {
      id: '01P',
      slug: 'meu-proj',
      title: 'Meu Projeto',
      summary: 'Resumo',
      areas: ['fullstack'],
      tags: ['TS'],
      contextProblem: 'C',
      solution: 'S',
      resultsMetrics: 'R',
      coverImage: {
        key: 'projects/01P/old-cover.webp',
        url: 'https://media.example.com/projects/01P/old-cover.webp',
        alt: 'Capa antiga',
        mimeType: 'image/webp',
        sizeBytes: 1000,
      },
      gallery: [],
      featured: false,
      status: 'published',
      publishedAt: '2026-01-01T00:00:00.000Z',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    };
    vi.mocked(d.projectRepo.findById).mockResolvedValue(existingProject);

    const uc = new UpdateProjectUseCase(
      d.projectRepo,
      d.stagedRepo,
      d.mediaStorage,
      d.cacheInvalidator,
      CLOCK,
      d.idGenerator,
      d.logger,
    );

    // Chave existing de outro projeto -> 400 BAD_REQUEST
    await expect(
      uc.execute({
        id: '01P',
        payload: {
          coverImage: { kind: 'existing', key: 'projects/OUTRO/roubada.webp', alt: 'Capa' },
        },
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', statusCode: 400 });

    // Troca capa + oculta para draft -> apaga old-cover.webp por diff e invalida cache público
    const { project } = await uc.execute({
      id: '01P',
      payload: {
        status: 'draft',
        coverImage: { kind: 'staged', uploadId: UUID_2, alt: 'Capa nova' },
      },
    });

    expect(project.status).toBe('draft');
    expect(d.mediaStorage.deleteFromPublicMedia).toHaveBeenCalledWith([
      'projects/01P/old-cover.webp',
    ]);
    expect(d.cacheInvalidator.invalidateBestEffort).toHaveBeenCalledWith([
      '/',
      '/projetos*',
      '/sitemap.xml',
    ]);
  });

  it('DeleteProjectUseCase não retorna falso 503 se limpeza de mídia R2 falhar após exclusão no banco (RB-10)', async () => {
    const d = makeProjectDeps();
    vi.mocked(d.projectRepo.findById).mockResolvedValueOnce({
      id: '01P',
      slug: 'proj-del',
      title: 'Del',
      summary: 'S',
      areas: ['rpa'],
      tags: ['Python'],
      contextProblem: 'C',
      solution: 'S',
      resultsMetrics: 'R',
      coverImage: {
        key: 'projects/01P/c.webp',
        url: 'https://media.example.com/projects/01P/c.webp',
        alt: 'Capa',
        mimeType: 'image/webp',
        sizeBytes: 1000,
      },
      gallery: [],
      featured: false,
      status: 'published',
      publishedAt: '2026-01-01T00:00:00.000Z',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    vi.mocked(d.mediaStorage.deleteFromPublicMedia).mockRejectedValueOnce(
      new Error('R2 timeout'),
    );

    const uc = new DeleteProjectUseCase(
      d.projectRepo,
      d.mediaStorage,
      d.cacheInvalidator,
      d.logger,
    );

    await expect(uc.execute({ id: '01P' })).resolves.toBeUndefined();
    expect(d.projectRepo.deleteWithSlugLock).toHaveBeenCalledWith('01P', 'proj-del');
    expect(d.logger.warn).toHaveBeenCalled();
    expect(d.cacheInvalidator.invalidateBestEffort).toHaveBeenCalled();
  });
});
