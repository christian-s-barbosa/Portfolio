import { describe, expect, it, vi } from 'vitest';
import type { AuthRepository } from '@/application/ports/authRepository';
import type { CacheInvalidatorPort } from '@/application/ports/cacheInvalidatorPort';
import type { CvRepository } from '@/application/ports/cvRepository';
import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { MessageRepository } from '@/application/ports/messageRepository';
import type { ProjectRepository } from '@/application/ports/projectRepository';
import type { ClockPort, LoggerPort } from '@/application/ports/systemPorts';
import { DeleteInboxMessageUseCase } from '@/application/use-cases/admin-inbox/deleteInboxMessage';
import { ExportBackupUseCase } from '@/application/use-cases/admin-inbox/exportBackup';
import { ListInboxMessagesUseCase } from '@/application/use-cases/admin-inbox/listInboxMessages';
import { ToggleMessageReadUseCase } from '@/application/use-cases/admin-inbox/toggleMessageRead';
import { DeleteCvUseCase } from '@/application/use-cases/admin-media/deleteCv';
import { GetAdminCvUseCase } from '@/application/use-cases/admin-media/getAdminCv';
import { GetAdminProjectUseCase } from '@/application/use-cases/admin-projects/getAdminProject';
import { ListAdminProjectsUseCase } from '@/application/use-cases/admin-projects/listAdminProjects';
import { GetAdminMeUseCase } from '@/application/use-cases/auth/getAdminMe';
import { GetHomeDataUseCase } from '@/application/use-cases/public/getHomeData';
import { GetPublishedProjectBySlugUseCase } from '@/application/use-cases/public/getPublishedProjectBySlug';
import { GetSitemapEntriesUseCase } from '@/application/use-cases/public/getSitemapEntries';
import { ListPublishedProjectsUseCase } from '@/application/use-cases/public/listPublishedProjects';
import { ResolveCvDownloadUseCase } from '@/application/use-cases/public/resolveCvDownload';
import type { ContactMessage } from '@/domain/contact/contactTypes';
import type { CvRecord } from '@/domain/cv/cvTypes';
import type { Project } from '@/domain/project/projectTypes';

const CLOCK: ClockPort = {
  now: () => new Date('2026-06-15T12:00:00.000Z'),
  nowEpochSec: () => Math.floor(Date.parse('2026-06-15T12:00:00.000Z') / 1000),
};

const PUBLISHED: Project = {
  id: '01P1',
  slug: 'sistema-rpa',
  title: 'Sistema RPA',
  summary: 'Automação de faturamento.',
  areas: ['rpa'],
  tags: ['Python'],
  contextProblem: 'Contexto **RPA**.',
  solution: '```python\nprint("ok")\n```',
  resultsMetrics: '-80% tempo manual.',
  gallery: [],
  featured: true,
  status: 'published',
  publishedAt: '2026-05-10T10:00:00.000Z',
  createdAt: '2026-05-01T10:00:00.000Z',
  updatedAt: '2026-05-12T10:00:00.000Z',
};

const DRAFT: Project = {
  ...PUBLISHED,
  id: '01P2',
  slug: 'rascunho-secreto',
  title: 'Rascunho Secreto',
  status: 'draft',
  updatedAt: '2026-06-14T10:00:00.000Z',
};

const CV: CvRecord = {
  key: 'cv/curriculo.pdf',
  url: 'https://media.example.com/cv/curriculo.pdf',
  fileName: 'curriculo.pdf',
  sizeBytes: 50_000,
  updatedAt: '2026-06-01T10:00:00.000Z',
};

const MSG: ContactMessage = {
  id: '01M1',
  name: 'Ana',
  email: 'ana@example.com',
  message: 'Olá, quero conversar.',
  read: false,
  emailDeliveryStatus: 'sent',
  createdAt: '2026-06-10T10:00:00.000Z',
  expiresAt: CLOCK.nowEpochSec() + 86_400,
};

describe('Casos de uso public/*, admin-inbox/*, admin-media/CV, GetAdminMe e List/GetAdminProject', () => {
  it('cobre fluxos públicos (Home, Catálogo, Estudo de caso 200/404 rascunho, Sitemap, CV)', async () => {
    const projectRepo: ProjectRepository = {
      listSummariesByStatus: vi.fn(async (s) => (s === 'published' ? [PUBLISHED] : [DRAFT])),
      findById: vi.fn(async (id) => (id === DRAFT.id ? DRAFT : PUBLISHED)),
      findBySlug: vi.fn(async (slug) => (slug === DRAFT.slug ? DRAFT : slug === PUBLISHED.slug ? PUBLISHED : null)),
      isSlugAvailable: vi.fn(async () => true),
      getAllFullProjectsForBackup: vi.fn(async () => [PUBLISHED, DRAFT]),
      createWithSlugLock: vi.fn(async () => {}),
      updateWithOptionalSlugRename: vi.fn(async () => {}),
      deleteWithSlugLock: vi.fn(async () => {}),
    };
    const cvRepo: CvRepository = {
      getCurrent: vi.fn(async () => CV),
      saveCurrent: vi.fn(async () => {}),
      deleteCurrent: vi.fn(async () => {}),
    };

    const home = await new GetHomeDataUseCase(projectRepo, cvRepo).execute();
    expect(home.featuredProjects).toHaveLength(1);
    expect(home.cv?.fileName).toBe('curriculo.pdf');

    const list = await new ListPublishedProjectsUseCase(projectRepo).execute({ area: 'rpa' });
    expect(list.activeArea).toBe('rpa');
    expect(list.projects).toHaveLength(1);

    const detail = await new GetPublishedProjectBySlugUseCase(projectRepo).execute({
      slug: 'sistema-rpa',
    });
    expect(detail.renderedHtml.solutionHtml).toContain('<pre class="shiki" tabindex="0">');

    // Rascunho retorna 404 na rota pública (RB-02)
    await expect(
      new GetPublishedProjectBySlugUseCase(projectRepo).execute({ slug: 'rascunho-secreto' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', statusCode: 404 });

    const sitemap = await new GetSitemapEntriesUseCase(
      projectRepo,
      'https://portfolio.example.com/',
    ).execute();
    expect(sitemap.map((e) => e.url)).toEqual([
      'https://portfolio.example.com/',
      'https://portfolio.example.com/projetos',
      'https://portfolio.example.com/projetos/sistema-rpa',
    ]);

    const cvDl = await new ResolveCvDownloadUseCase(cvRepo).execute();
    expect(cvDl.redirectUrl).toBe(CV.url);

    // Admin list & preview (aceita rascunho)
    const adminList = await new ListAdminProjectsUseCase(projectRepo).execute();
    expect(adminList.map((p) => p.id)).toEqual(['01P2', '01P1']);

    const preview = await new GetAdminProjectUseCase(projectRepo).execute({
      id: DRAFT.id,
      renderHtml: true,
    });
    expect(preview.renderedHtml?.contextProblemHtml).toContain('<strong>RPA</strong>');
  });

  it('cobre admin-inbox (listar, alternar lida com check LGPD, excluir, backup), DeleteCv idempotente e GetAdminMe', async () => {
    const messageRepo: MessageRepository = {
      create: vi.fn(async () => {}),
      updateEmailDelivery: vi.fn(async () => {}),
      listActiveDesc: vi.fn(async () => [MSG]),
      findById: vi.fn(async () => MSG),
      updateReadStatus: vi.fn(async (_id, read) => ({ ...MSG, read })),
      deleteById: vi.fn(async () => true),
    };
    const projectRepo: ProjectRepository = {
      listSummariesByStatus: vi.fn(async () => []),
      findById: vi.fn(async () => null),
      findBySlug: vi.fn(async () => null),
      isSlugAvailable: vi.fn(async () => true),
      getAllFullProjectsForBackup: vi.fn(async () => [PUBLISHED]),
      createWithSlugLock: vi.fn(async () => {}),
      updateWithOptionalSlugRename: vi.fn(async () => {}),
      deleteWithSlugLock: vi.fn(async () => {}),
    };
    const cvRepo: CvRepository = {
      getCurrent: vi.fn(async () => CV),
      saveCurrent: vi.fn(async () => {}),
      deleteCurrent: vi.fn(async () => {}),
    };
    const mediaStorage = {
      deleteFromPublicMedia: vi.fn(async () => {}),
    } as unknown as MediaStoragePort;
    const cacheInvalidator: CacheInvalidatorPort = {
      invalidateBestEffort: vi.fn(async () => {}),
    };
    const logger: LoggerPort = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    const authRepo = {
      getOwnerCredential: vi.fn(async () => ({
        email: 'owner@example.com',
        passwordHash: 'h',
        passwordSalt: 's',
        updatedAt: '2026-01-01T00:00:00.000Z',
      })),
    } as unknown as AuthRepository;

    const msgs = await new ListInboxMessagesUseCase(messageRepo, CLOCK).execute();
    expect(msgs).toHaveLength(1);

    const toggled = await new ToggleMessageReadUseCase(messageRepo, CLOCK).execute({
      id: MSG.id,
      payload: { read: true },
    });
    expect(toggled.read).toBe(true);
    expect(messageRepo.updateReadStatus).toHaveBeenCalledWith(
      MSG.id,
      true,
      CLOCK.nowEpochSec(),
    );

    await new DeleteInboxMessageUseCase(messageRepo).execute({ id: MSG.id });
    expect(messageRepo.deleteById).toHaveBeenCalledWith(MSG.id);

    const backup = await new ExportBackupUseCase(projectRepo, messageRepo, CLOCK).execute();
    expect(backup.schemaVersion).toBe('1.0');
    expect(backup.projects).toHaveLength(1);
    expect(backup.messages).toHaveLength(1);

    expect(await new GetAdminCvUseCase(cvRepo).execute()).toEqual(CV);
    await new DeleteCvUseCase(cvRepo, mediaStorage, cacheInvalidator, logger).execute();
    expect(cvRepo.deleteCurrent).toHaveBeenCalledTimes(1);
    expect(cacheInvalidator.invalidateBestEffort).toHaveBeenCalledWith(['/']);

    const me = await new GetAdminMeUseCase(authRepo).execute({
      session: {
        tokenHash: 'h',
        createdAt: '2026-06-15T10:00:00.000Z',
        lastActivityAt: '2026-06-15T11:00:00.000Z',
        absoluteExpiresAt: CLOCK.nowEpochSec() + 80_000,
        idleExpiresAt: CLOCK.nowEpochSec() + 3_600,
        expiresAt: CLOCK.nowEpochSec() + 80_000,
      },
    });
    expect(me.authenticated).toBe(true);
    expect(me.email).toBe('owner@example.com');
  });
});
