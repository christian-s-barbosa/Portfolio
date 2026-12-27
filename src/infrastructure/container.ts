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
import type {
  ClockPort,
  IdGeneratorPort,
  LoggerPort,
  PasswordHasherPort,
} from '@/application/ports/systemPorts';
import { DeleteInboxMessageUseCase } from '@/application/use-cases/admin-inbox/deleteInboxMessage';
import { ExportBackupUseCase } from '@/application/use-cases/admin-inbox/exportBackup';
import { ListInboxMessagesUseCase } from '@/application/use-cases/admin-inbox/listInboxMessages';
import { ToggleMessageReadUseCase } from '@/application/use-cases/admin-inbox/toggleMessageRead';
import { ConfirmUploadUseCase } from '@/application/use-cases/admin-media/confirmUpload';
import { DeleteCvUseCase } from '@/application/use-cases/admin-media/deleteCv';
import { GetAdminCvUseCase } from '@/application/use-cases/admin-media/getAdminCv';
import { PresignUploadUseCase } from '@/application/use-cases/admin-media/presignUpload';
import { CreateProjectUseCase } from '@/application/use-cases/admin-projects/createProject';
import { DeleteProjectUseCase } from '@/application/use-cases/admin-projects/deleteProject';
import { GetAdminProjectUseCase } from '@/application/use-cases/admin-projects/getAdminProject';
import { ListAdminProjectsUseCase } from '@/application/use-cases/admin-projects/listAdminProjects';
import { UpdateProjectUseCase } from '@/application/use-cases/admin-projects/updateProject';
import { ConfirmPasswordRecoveryUseCase } from '@/application/use-cases/auth/confirmPasswordRecovery';
import { GetAdminMeUseCase } from '@/application/use-cases/auth/getAdminMe';
import { LoginAdminUseCase } from '@/application/use-cases/auth/loginAdmin';
import { LogoutAdminUseCase } from '@/application/use-cases/auth/logoutAdmin';
import { RequestPasswordRecoveryUseCase } from '@/application/use-cases/auth/requestPasswordRecovery';
import { ValidateAdminSessionUseCase } from '@/application/use-cases/auth/validateAdminSession';
import { GetHomeDataUseCase } from '@/application/use-cases/public/getHomeData';
import { GetPublishedProjectBySlugUseCase } from '@/application/use-cases/public/getPublishedProjectBySlug';
import { GetSitemapEntriesUseCase } from '@/application/use-cases/public/getSitemapEntries';
import { ListPublishedProjectsUseCase } from '@/application/use-cases/public/listPublishedProjects';
import { ResolveCvDownloadUseCase } from '@/application/use-cases/public/resolveCvDownload';
import { SubmitContactMessageUseCase } from '@/application/use-cases/public/submitContactMessage';
import type { Project } from '@/domain/project/projectTypes';
import { CloudFrontInvalidator } from '@/infrastructure/cdn/cloudfrontInvalidator';
import { getEnv, type AppEnv } from '@/infrastructure/config/env';
import { getSharedSecretsProvider } from '@/infrastructure/config/ssmSecretsProvider';
import { getDynamoDocumentClient } from '@/infrastructure/dynamodb/client';
import { DynamoAuthRepository } from '@/infrastructure/dynamodb/dynamoAuthRepo';
import { DynamoCvRepository } from '@/infrastructure/dynamodb/dynamoCvRepo';
import { DynamoMessageRepository } from '@/infrastructure/dynamodb/dynamoMessageRepo';
import { DynamoProjectRepository } from '@/infrastructure/dynamodb/dynamoProjectRepo';
import { DynamoRateLimitRepository } from '@/infrastructure/dynamodb/dynamoRateLimitRepo';
import { DynamoStagedUploadRepository } from '@/infrastructure/dynamodb/dynamoStagedUploadRepo';
import { ResendEmailNotifier } from '@/infrastructure/email/resendEmailNotifier';
import { createLogger } from '@/infrastructure/logging/logger';
import { CryptoIdGenerator, SystemClock } from '@/infrastructure/security/cryptoIdGenerator';
import { ScryptPasswordHasher } from '@/infrastructure/security/scryptPasswordHasher';
import { TurnstileVerifier } from '@/infrastructure/security/turnstileVerifier';
import { R2MediaStorage } from '@/infrastructure/storage/r2MediaStorage';
import { createInMemoryE2ePorts } from '@/infrastructure/testing/inMemoryE2ePorts';

export interface AppUseCases {
  readonly getHomeData: GetHomeDataUseCase;
  readonly listPublishedProjects: ListPublishedProjectsUseCase;
  readonly getPublishedProjectBySlug: GetPublishedProjectBySlugUseCase;
  readonly getSitemapEntries: GetSitemapEntriesUseCase;
  readonly resolveCvDownload: ResolveCvDownloadUseCase;
  readonly submitContactMessage: SubmitContactMessageUseCase;
  readonly loginAdmin: LoginAdminUseCase;
  readonly validateAdminSession: ValidateAdminSessionUseCase;
  readonly getAdminMe: GetAdminMeUseCase;
  readonly logoutAdmin: LogoutAdminUseCase;
  readonly requestPasswordRecovery: RequestPasswordRecoveryUseCase;
  readonly confirmPasswordRecovery: ConfirmPasswordRecoveryUseCase;
  readonly listAdminProjects: ListAdminProjectsUseCase;
  readonly getAdminProject: GetAdminProjectUseCase;
  readonly createProject: CreateProjectUseCase;
  readonly updateProject: UpdateProjectUseCase;
  readonly deleteProject: DeleteProjectUseCase;
  readonly presignUpload: PresignUploadUseCase;
  readonly confirmUpload: ConfirmUploadUseCase;
  readonly getAdminCv: GetAdminCvUseCase;
  readonly deleteCv: DeleteCvUseCase;
  readonly listInboxMessages: ListInboxMessagesUseCase;
  readonly toggleMessageRead: ToggleMessageReadUseCase;
  readonly deleteInboxMessage: DeleteInboxMessageUseCase;
  readonly exportBackup: ExportBackupUseCase;
}

export interface AppContainer {
  readonly env: AppEnv;
  readonly logger: LoggerPort;
  readonly secretsProvider: SecretsProviderPort;
  readonly clock: ClockPort;
  readonly idGenerator: IdGeneratorPort;
  readonly passwordHasher: PasswordHasherPort;
  readonly useCases: AppUseCases;
  readonly isStubMode: boolean;
}

const STUB_SECRETS: AppSecrets = {
  originVerifyCurrent: 'csp-extraction-stub-origin-verify-value',
  ipHmacSecret: 'csp-extraction-stub-ip-hmac-secret-value',
  turnstileSecretKey: '1x0000000000000000000000000000000AA',
  resendApiKey: 'stub-not-a-real-key',
  ownerNotificationEmail: 'owner@example.test',
  r2AccessKeyId: 'stub-r2-access-key',
  r2SecretAccessKey: 'stub-r2-secret-key',
};

const STUB_PROJECT: Project = {
  id: '01J0000000000000000000STUB',
  slug: 'stub-slug',
  title: 'Projeto Stub CSP',
  summary: 'Projeto stub para extração determinística de hashes CSP pós-build.',
  areas: ['fullstack'],
  tags: ['TypeScript', 'Astro'],
  contextProblem: 'Contexto de validação de build.',
  solution: '```ts\nconst status = "ok";\n```',
  resultsMetrics: 'Zero inline styles no realce Shiki.',
  coverImage: {
    key: 'projects/stub/cover.webp',
    url: 'https://media.example.test/projects/stub/cover.webp',
    alt: 'Capa ilustrativa stub',
    mimeType: 'image/webp',
    sizeBytes: 1024,
  },
  gallery: [],
  featured: true,
  status: 'published',
  publishedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/**
 * O modo stub em memória existe EXCLUSIVAMENTE para o passo pós-build
 * `scripts/generate-csp-hashes.ts` e é estritamente recusado em `production`.
 */
export function isCspHashExtractionMode(
  source: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (source.NODE_ENV === 'production') {
    return false;
  }
  return source.NODE_ENV === 'test' && source.CSP_HASH_EXTRACTION_MODE === '1';
}

/**
 * Modo in-memory exclusivo para testes E2E Playwright (NODE_ENV=test + E2E_IN_MEMORY_MODE=1).
 * Estritamente recusado em `production` e `development`; mantém CSP real ativa.
 */
export function isE2eInMemoryMode(
  source: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (source.NODE_ENV === 'production') {
    return false;
  }
  return source.NODE_ENV === 'test' && source.E2E_IN_MEMORY_MODE === '1';
}

function createStubPorts(): {
  projectRepository: ProjectRepository;
  cvRepository: CvRepository;
  messageRepository: MessageRepository;
  authRepository: AuthRepository;
  rateLimitRepository: RateLimitRepository;
  stagedUploadRepository: StagedUploadRepository;
  mediaStorage: MediaStoragePort;
  emailNotifier: EmailNotifierPort;
  antiSpamVerifier: AntiSpamVerifierPort;
  cacheInvalidator: CacheInvalidatorPort;
  secretsProvider: SecretsProviderPort;
} {
  return {
    secretsProvider: { async getSecrets() { return STUB_SECRETS; } },
    projectRepository: {
      async listSummariesByStatus(status) {
        return status === 'published' ? [STUB_PROJECT] : [];
      },
      async findById(id) {
        return id === STUB_PROJECT.id ? STUB_PROJECT : null;
      },
      async findBySlug(slug) {
        return slug === STUB_PROJECT.slug ? STUB_PROJECT : null;
      },
      async isSlugAvailable() { return true; },
      async getAllFullProjectsForBackup() { return [STUB_PROJECT]; },
      async createWithSlugLock() {},
      async updateWithOptionalSlugRename() {},
      async deleteWithSlugLock() {},
    },
    cvRepository: {
      async getCurrent() { return null; },
      async saveCurrent() {},
      async deleteCurrent() {},
    },
    messageRepository: {
      async create() {},
      async updateEmailDelivery() {},
      async listActiveDesc() { return []; },
      async findById() { return null; },
      async updateReadStatus() { return null; },
      async deleteById() { return false; },
    },
    authRepository: {
      async getOwnerCredential() { return null; },
      async createSession() {},
      async findSession() { return null; },
      async touchSessionIdle() {},
      async deleteSession() {},
      async revokeAllSessions() {},
      async createRecoveryToken() {},
      async findRecoveryToken() { return null; },
      async consumeRecoveryTokenAndUpdatePassword() { return false; },
    },
    rateLimitRepository: {
      async consumeFixedWindow() { return { allowed: true, retryAfterSec: 0, currentCount: 1 }; },
      async checkLoginLockout() { return { locked: false, retryAfterSec: 0 }; },
      async recordLoginFailure() { return { locked: false, retryAfterSec: 0 }; },
      async resetLoginFailures() {},
    },
    stagedUploadRepository: {
      async save() {},
      async findActiveById() { return null; },
      async deleteById() {},
    },
    mediaStorage: {
      async createStagingPresignedPut() { return { uploadUrl: 'https://r2.example.test/put', requiredHeaders: {} }; },
      async headAndReadPrefixFromStaging() { return null; },
      async promoteTmpToVerifiedStaging() {},
      async createStagingPresignedGet() { return 'https://r2.example.test/get'; },
      async promoteStagingToPublicMedia() { return { publicUrl: 'https://media.example.test/stub' }; },
      async deleteFromStaging() {},
      async deleteFromPublicMedia() {},
    },
    emailNotifier: {
      async sendContactNotification() {},
      async sendRecoveryLink() {},
    },
    antiSpamVerifier: {
      async verifyTurnstileToken() { return false; },
    },
    cacheInvalidator: {
      async invalidateBestEffort() {},
    },
  };
}

let cachedContainer: AppContainer | null = null;

export function getContainer(): AppContainer {
  if (cachedContainer !== null) {
    return cachedContainer;
  }

  const env = getEnv();
  const logger = createLogger();
  const clock = new SystemClock();
  const idGenerator = new CryptoIdGenerator();
  const passwordHasher = new ScryptPasswordHasher();
  const stubMode = isCspHashExtractionMode(process.env);
  const e2eMode = !stubMode && isE2eInMemoryMode(process.env);

  let ports: ReturnType<typeof createStubPorts>;

  if (stubMode) {
    ports = createStubPorts();
  } else if (e2eMode) {
    ports = createInMemoryE2ePorts(process.env);
  } else {
    const secretsProvider = getSharedSecretsProvider({
      region: env.AWS_REGION,
      parameterName: env.SSM_SECRETS_PARAM_NAME,
      logger,
    });
    const docClient = getDynamoDocumentClient(env.AWS_REGION);

    ports = {
      secretsProvider,
      projectRepository: new DynamoProjectRepository(docClient, env.DYNAMODB_TABLE_NAME),
      cvRepository: new DynamoCvRepository(docClient, env.DYNAMODB_TABLE_NAME),
      messageRepository: new DynamoMessageRepository(docClient, env.DYNAMODB_TABLE_NAME),
      authRepository: new DynamoAuthRepository(docClient, env.DYNAMODB_TABLE_NAME),
      rateLimitRepository: new DynamoRateLimitRepository(docClient, env.DYNAMODB_TABLE_NAME),
      stagedUploadRepository: new DynamoStagedUploadRepository(docClient, env.DYNAMODB_TABLE_NAME),
      mediaStorage: new R2MediaStorage({
        accountId: env.R2_ACCOUNT_ID,
        stagingBucket: env.R2_STAGING_BUCKET,
        mediaBucket: env.R2_MEDIA_BUCKET,
        mediaPublicUrl: env.MEDIA_PUBLIC_URL,
        secretsProvider,
      }),
      emailNotifier: new ResendEmailNotifier({
        fromEmail: env.RESEND_FROM_EMAIL,
        secretsProvider,
      }),
      antiSpamVerifier: new TurnstileVerifier({
        secretsProvider,
        logger,
      }),
      cacheInvalidator: new CloudFrontInvalidator({
        distributionId: env.CLOUDFRONT_DISTRIBUTION_ID,
        logger,
        idGenerator,
      }),
    };
  }

  const useCases: AppUseCases = {
    getHomeData: new GetHomeDataUseCase(ports.projectRepository, ports.cvRepository),
    listPublishedProjects: new ListPublishedProjectsUseCase(ports.projectRepository),
    getPublishedProjectBySlug: new GetPublishedProjectBySlugUseCase(ports.projectRepository),
    getSitemapEntries: new GetSitemapEntriesUseCase(
      ports.projectRepository,
      env.PUBLIC_SITE_URL,
    ),
    resolveCvDownload: new ResolveCvDownloadUseCase(ports.cvRepository),
    submitContactMessage: new SubmitContactMessageUseCase(
      ports.messageRepository,
      ports.rateLimitRepository,
      ports.antiSpamVerifier,
      ports.emailNotifier,
      ports.secretsProvider,
      clock,
      idGenerator,
      logger,
    ),
    loginAdmin: new LoginAdminUseCase(
      ports.authRepository,
      ports.rateLimitRepository,
      ports.secretsProvider,
      passwordHasher,
      clock,
      idGenerator,
    ),
    validateAdminSession: new ValidateAdminSessionUseCase(
      ports.authRepository,
      clock,
      idGenerator,
    ),
    getAdminMe: new GetAdminMeUseCase(ports.authRepository),
    logoutAdmin: new LogoutAdminUseCase(ports.authRepository, idGenerator),
    requestPasswordRecovery: new RequestPasswordRecoveryUseCase(
      ports.authRepository,
      ports.rateLimitRepository,
      ports.emailNotifier,
      ports.secretsProvider,
      clock,
      idGenerator,
      logger,
      env.PUBLIC_SITE_URL,
    ),
    confirmPasswordRecovery: new ConfirmPasswordRecoveryUseCase(
      ports.authRepository,
      ports.rateLimitRepository,
      ports.secretsProvider,
      passwordHasher,
      clock,
      idGenerator,
    ),
    listAdminProjects: new ListAdminProjectsUseCase(ports.projectRepository),
    getAdminProject: new GetAdminProjectUseCase(ports.projectRepository),
    createProject: new CreateProjectUseCase(
      ports.projectRepository,
      ports.stagedUploadRepository,
      ports.mediaStorage,
      ports.cacheInvalidator,
      clock,
      idGenerator,
      logger,
    ),
    updateProject: new UpdateProjectUseCase(
      ports.projectRepository,
      ports.stagedUploadRepository,
      ports.mediaStorage,
      ports.cacheInvalidator,
      clock,
      idGenerator,
      logger,
    ),
    deleteProject: new DeleteProjectUseCase(
      ports.projectRepository,
      ports.mediaStorage,
      ports.cacheInvalidator,
      logger,
    ),
    presignUpload: new PresignUploadUseCase(ports.mediaStorage, idGenerator),
    confirmUpload: new ConfirmUploadUseCase(
      ports.mediaStorage,
      ports.stagedUploadRepository,
      ports.cvRepository,
      ports.cacheInvalidator,
      clock,
      idGenerator,
      logger,
    ),
    getAdminCv: new GetAdminCvUseCase(ports.cvRepository),
    deleteCv: new DeleteCvUseCase(
      ports.cvRepository,
      ports.mediaStorage,
      ports.cacheInvalidator,
      logger,
    ),
    listInboxMessages: new ListInboxMessagesUseCase(ports.messageRepository, clock),
    toggleMessageRead: new ToggleMessageReadUseCase(ports.messageRepository, clock),
    deleteInboxMessage: new DeleteInboxMessageUseCase(ports.messageRepository),
    exportBackup: new ExportBackupUseCase(
      ports.projectRepository,
      ports.messageRepository,
      clock,
    ),
  };

  cachedContainer = {
    env,
    logger,
    secretsProvider: ports.secretsProvider,
    clock,
    idGenerator,
    passwordHasher,
    useCases,
    isStubMode: stubMode,
  };

  return cachedContainer;
}

export function resetContainerForTests(): void {
  cachedContainer = null;
}
