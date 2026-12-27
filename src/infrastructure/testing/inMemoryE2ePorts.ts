import { scryptSync } from 'node:crypto';
import type { AntiSpamVerifierPort } from '@/application/ports/antiSpamVerifierPort';
import type { AuthRepository } from '@/application/ports/authRepository';
import type { CacheInvalidatorPort } from '@/application/ports/cacheInvalidatorPort';
import type { CvRepository } from '@/application/ports/cvRepository';
import type { EmailNotifierPort } from '@/application/ports/emailNotifierPort';
import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { MessageRepository } from '@/application/ports/messageRepository';
import type { ProjectRepository } from '@/application/ports/projectRepository';
import type { RateLimitRepository } from '@/application/ports/rateLimitRepository';
import type { AppSecrets, SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type { StagedUploadRepository } from '@/application/ports/stagedUploadRepository';
import type { AdminSession, OwnerCredential, RecoveryToken } from '@/domain/auth/authTypes';
import type { ContactMessage } from '@/domain/contact/contactTypes';
import type { CvRecord } from '@/domain/cv/cvTypes';
import { AppError } from '@/domain/errors/appError';
import { sortPublishedProjects } from '@/domain/project/projectRules';
import type { Project, ProjectSummary } from '@/domain/project/projectTypes';
import type { StagedUpload } from '@/domain/upload/uploadTypes';

export interface InMemoryPortBundle {
  readonly secretsProvider: SecretsProviderPort;
  readonly projectRepository: ProjectRepository;
  readonly cvRepository: CvRepository;
  readonly messageRepository: MessageRepository;
  readonly authRepository: AuthRepository;
  readonly rateLimitRepository: RateLimitRepository;
  readonly stagedUploadRepository: StagedUploadRepository;
  readonly mediaStorage: MediaStoragePort;
  readonly emailNotifier: EmailNotifierPort;
  readonly antiSpamVerifier: AntiSpamVerifierPort;
  readonly cacheInvalidator: CacheInvalidatorPort;
}

function toSummary(project: Project): ProjectSummary {
  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    areas: project.areas,
    tags: project.tags,
    ...(project.coverImage !== undefined ? { coverImage: project.coverImage } : {}),
    ...(project.projectDate !== undefined ? { projectDate: project.projectDate } : {}),
    featured: project.featured,
    status: project.status,
    ...(project.publishedAt !== undefined ? { publishedAt: project.publishedAt } : {}),
    updatedAt: project.updatedAt,
  };
}

/**
 * Harness exclusivamente para testes E2E em navegador (NODE_ENV=test && E2E_IN_MEMORY_MODE=1).
 * Jamais executado em production ou development; mantém CSP real carregada de dist/server/csp-hashes.json.
 */
export function createInMemoryE2ePorts(
  source: Readonly<Record<string, string | undefined>> = process.env,
): InMemoryPortBundle {
  const adminEmail = (source.E2E_ADMIN_EMAIL ?? 'owner@e2e.test').trim().toLowerCase();
  const adminPassword = source.E2E_ADMIN_PASSWORD ?? 'E2eTestPassword#2026!';
  const salt = '0123456789abcdef0123456789abcdef';
  const passwordHash = scryptSync(adminPassword, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  }).toString('hex');

  let ownerCredential: OwnerCredential = {
    email: adminEmail,
    passwordHash,
    passwordSalt: salt,
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const projects = new Map<string, Project>([
    [
      '01J0000000000000000000E2E1',
      {
        id: '01J0000000000000000000E2E1',
        slug: 'orquestrador-rpa-vagas',
        title: 'Orquestrador de Coleta & Vagas',
        summary:
          'Pipeline automatizado com deduplicação e alertas estruturados que reduziu 85% do tempo semanal de triagem.',
        areas: ['fullstack', 'rpa'],
        tags: ['TypeScript', 'Playwright', 'Astro', 'DynamoDB'],
        contextProblem:
          'Acompanhar dezenas de portais diariamente consumia horas de triagem manual e gerava duplicidade frequente.',
        solution:
          'Arquitetura modular com realce de código sem estilos inline:\n\n```ts\nexport function normalizeTitle(input: string): string {\n  return input.trim().toLowerCase();\n}\n```',
        resultsMetrics:
          '- **-85%** no tempo semanal de triagem manual.\n- **100%** dos testes executáveis offline.\n- **US$ 0,00/mês** de custo operacional.',
        coverImage: {
          key: 'projects/e2e-1/cover.svg',
          url: '/favicon.svg',
          alt: 'Ilustração da arquitetura do orquestrador de coleta e alertas',
          mimeType: 'image/webp',
          sizeBytes: 1024,
        },
        gallery: [
          {
            key: 'projects/e2e-1/gal-1.svg',
            url: '/favicon.svg',
            alt: 'Tela 1 — Fluxo assíncrono de coleta paralela',
            mimeType: 'image/webp',
            sizeBytes: 1024,
          },
          {
            key: 'projects/e2e-1/gal-2.svg',
            url: '/favicon.svg',
            alt: 'Tela 2 — Painel de deduplicação e alertas',
            mimeType: 'image/webp',
            sizeBytes: 1024,
          },
        ],
        projectDate: '2026-12',
        demoUrl: 'https://demo.example.test/orquestrador',
        repoUrl: 'https://github.com/christian-s-barbosa/Portfolio',
        featured: true,
        status: 'published',
        publishedAt: '2026-12-10T10:00:00.000Z',
        createdAt: '2026-12-09T10:00:00.000Z',
        updatedAt: '2026-12-15T10:00:00.000Z',
      },
    ],
    [
      '01J0000000000000000000E2E2',
      {
        id: '01J0000000000000000000E2E2',
        slug: 'base-conhecimento-rag',
        title: 'Base de Conhecimento RAG Local',
        summary: 'Busca híbrida semântica sobre vaults Markdown técnicos com avaliação offline.',
        areas: ['dados'],
        tags: ['Python', 'SQL', 'Pandas'],
        contextProblem: 'Documentação técnica espalhada dificultava recuperação rápida.',
        solution: 'Indexação por seção Markdown com reranking leve em Python.',
        resultsMetrics: 'Aumento de 3x na velocidade de consulta técnica.',
        coverImage: {
          key: 'projects/e2e-2/cover.svg',
          url: '/favicon.svg',
          alt: 'Diagrama do pipeline RAG local com busca híbrida',
          mimeType: 'image/webp',
          sizeBytes: 2048,
        },
        gallery: [],
        projectDate: '2026-10',
        featured: true,
        status: 'published',
        publishedAt: '2026-10-12T10:00:00.000Z',
        createdAt: '2026-10-10T10:00:00.000Z',
        updatedAt: '2026-10-15T10:00:00.000Z',
      },
    ],
    [
      '01J0000000000000000000E2E3',
      {
        id: '01J0000000000000000000E2E3',
        slug: 'rascunho-interno-privado',
        title: 'Rascunho Interno em Construção',
        summary: 'Projeto ainda em rascunho para validar isolamento RB-02 e preview autenticado.',
        areas: ['fullstack'],
        tags: ['Astro'],
        contextProblem: 'Rascunho em edição.',
        solution: '```ts\nconst draft = true;\n```',
        resultsMetrics: 'Em medição.',
        gallery: [],
        featured: false,
        status: 'draft',
        createdAt: '2026-12-20T10:00:00.000Z',
        updatedAt: '2026-12-25T10:00:00.000Z',
      },
    ],
  ]);

  let currentCv: CvRecord | null = {
    key: 'cv/e2e-curriculo.pdf',
    url: 'https://media.example.test/cv/e2e-curriculo.pdf',
    fileName: 'curriculo-christian-barbosa.pdf',
    sizeBytes: 319_488,
    updatedAt: '2026-12-20T12:00:00.000Z',
  };

  const messages = new Map<string, ContactMessage>([
    [
      '01J0000000000000000000MSG1',
      {
        id: '01J0000000000000000000MSG1',
        name: 'Ana Souza',
        email: 'ana@empresa.test',
        message: 'Olá! Gostaria de conversar sobre uma oportunidade Full-Stack e RPA.',
        read: false,
        emailDeliveryStatus: 'failed',
        emailDeliveryError: 'SimulatedResendTimeout',
        createdAt: '2026-12-26T14:00:00.000Z',
        expiresAt: Math.floor(Date.now() / 1000) + 365 * 86_400,
      },
    ],
  ]);

  const sessions = new Map<string, AdminSession>();
  const recoveryTokens = new Map<string, RecoveryToken>();
  const stagedUploads = new Map<string, StagedUpload>();

  const secrets: AppSecrets = {
    originVerifyCurrent: 'e2e-origin-verify-secret-value',
    ipHmacSecret: 'e2e-ip-hmac-secret-value',
    turnstileSecretKey: 'e2e-turnstile-secret-key',
    resendApiKey: 'e2e-resend-api-key',
    ownerNotificationEmail: adminEmail,
    r2AccessKeyId: 'e2e-r2-access-key',
    r2SecretAccessKey: 'e2e-r2-secret-key',
  };

  return {
    secretsProvider: {
      async getSecrets() {
        return secrets;
      },
    },
    projectRepository: {
      async listSummariesByStatus(status) {
        const list = [...projects.values()]
          .filter((p) => p.status === status)
          .map(toSummary);
        return status === 'published' ? sortPublishedProjects(list) : list;
      },
      async findById(id) {
        return projects.get(id) ?? null;
      },
      async findBySlug(slug) {
        for (const p of projects.values()) {
          if (p.slug === slug) return p;
        }
        return null;
      },
      async isSlugAvailable(slug, excludeProjectId) {
        for (const p of projects.values()) {
          if (p.slug === slug && p.id !== excludeProjectId) return false;
        }
        return true;
      },
      async getAllFullProjectsForBackup() {
        return [...projects.values()];
      },
      async createWithSlugLock(project) {
        for (const existing of projects.values()) {
          if (existing.slug === project.slug) {
            throw new AppError('SLUG_CONFLICT', 'Este slug já está em uso por outro projeto.');
          }
        }
        projects.set(project.id, project);
      },
      async updateWithOptionalSlugRename(project) {
        for (const existing of projects.values()) {
          if (existing.slug === project.slug && existing.id !== project.id) {
            throw new AppError('SLUG_CONFLICT', 'Este slug já está em uso por outro projeto.');
          }
        }
        projects.set(project.id, project);
      },
      async deleteWithSlugLock(id) {
        projects.delete(id);
      },
    },
    cvRepository: {
      async getCurrent() {
        return currentCv;
      },
      async saveCurrent(record) {
        currentCv = record;
      },
      async deleteCurrent() {
        currentCv = null;
      },
    },
    messageRepository: {
      async create(message) {
        messages.set(message.id, message);
      },
      async updateEmailDelivery(id, status, errorSummary) {
        const existing = messages.get(id);
        if (existing !== undefined) {
          messages.set(id, {
            ...existing,
            emailDeliveryStatus: status,
            ...(errorSummary !== undefined ? { emailDeliveryError: errorSummary } : {}),
          });
        }
      },
      async listActiveDesc(nowEpochSec) {
        return [...messages.values()]
          .filter((m) => m.expiresAt > nowEpochSec)
          .sort((a, b) => (a.id < b.id ? 1 : -1));
      },
      async findById(id) {
        return messages.get(id) ?? null;
      },
      async updateReadStatus(id, read, nowEpochSec) {
        const existing = messages.get(id);
        if (existing === undefined || existing.expiresAt <= nowEpochSec) {
          return null;
        }
        const updated: ContactMessage = { ...existing, read };
        messages.set(id, updated);
        return updated;
      },
      async deleteById(id) {
        return messages.delete(id);
      },
    },
    authRepository: {
      async getOwnerCredential() {
        return ownerCredential;
      },
      async createSession(session) {
        sessions.set(session.tokenHash, session);
      },
      async findSession(tokenHash) {
        return sessions.get(tokenHash) ?? null;
      },
      async touchSessionIdle(tokenHash, lastActivityAt, idleExpiresAt) {
        const existing = sessions.get(tokenHash);
        if (existing !== undefined) {
          sessions.set(tokenHash, { ...existing, lastActivityAt, idleExpiresAt });
        }
      },
      async deleteSession(tokenHash) {
        sessions.delete(tokenHash);
      },
      async revokeAllSessions() {
        sessions.clear();
      },
      async createRecoveryToken(token) {
        recoveryTokens.set(token.tokenHash, token);
      },
      async findRecoveryToken(tokenHash) {
        return recoveryTokens.get(tokenHash) ?? null;
      },
      async consumeRecoveryTokenAndUpdatePassword(params) {
        const existing = recoveryTokens.get(params.tokenHash);
        if (
          existing === undefined ||
          existing.used ||
          existing.expiresAt <= params.nowEpochSec
        ) {
          return false;
        }
        recoveryTokens.set(params.tokenHash, { ...existing, used: true });
        ownerCredential = {
          ...ownerCredential,
          passwordHash: params.newPasswordHash,
          passwordSalt: params.newPasswordSalt,
          updatedAt: params.updatedAt,
        };
        return true;
      },
    },
    rateLimitRepository: {
      async consumeFixedWindow() {
        return { allowed: true, retryAfterSec: 0, currentCount: 1 };
      },
      async checkLoginLockout() {
        return { locked: false, retryAfterSec: 0 };
      },
      async recordLoginFailure() {
        return { locked: false, retryAfterSec: 0 };
      },
      async resetLoginFailures() {},
    },
    stagedUploadRepository: {
      async save(upload) {
        stagedUploads.set(upload.uploadId, upload);
      },
      async findActiveById(uploadId, nowEpochSec) {
        const found = stagedUploads.get(uploadId);
        if (found === undefined || found.expiresAt <= nowEpochSec) {
          return null;
        }
        return found;
      },
      async deleteById(uploadId) {
        stagedUploads.delete(uploadId);
      },
    },
    mediaStorage: {
      async createStagingPresignedPut(params) {
        return {
          uploadUrl: `https://r2.example.test/staging/${params.tmpKey}`,
          requiredHeaders: {},
        };
      },
      async headAndReadPrefixFromStaging() {
        return null;
      },
      async promoteTmpToVerifiedStaging() {},
      async createStagingPresignedGet(verifiedKey) {
        return `https://r2.example.test/staging/${verifiedKey}`;
      },
      async promoteStagingToPublicMedia(params) {
        return { publicUrl: `https://media.example.test/${params.targetKey}` };
      },
      async deleteFromStaging() {},
      async deleteFromPublicMedia() {},
    },
    emailNotifier: {
      async sendContactNotification() {},
      async sendRecoveryLink() {},
    },
    antiSpamVerifier: {
      async verifyTurnstileToken(token) {
        return token === 'e2e-pass-token';
      },
    },
    cacheInvalidator: {
      async invalidateBestEffort() {},
    },
  };
}
