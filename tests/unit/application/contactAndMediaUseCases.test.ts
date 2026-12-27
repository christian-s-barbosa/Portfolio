import { describe, expect, it, vi } from 'vitest';
import type { AntiSpamVerifierPort } from '@/application/ports/antiSpamVerifierPort';
import type { CacheInvalidatorPort } from '@/application/ports/cacheInvalidatorPort';
import type { CvRepository } from '@/application/ports/cvRepository';
import type { EmailNotifierPort } from '@/application/ports/emailNotifierPort';
import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { MessageRepository } from '@/application/ports/messageRepository';
import type { RateLimitRepository } from '@/application/ports/rateLimitRepository';
import type { AppSecrets, SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type { StagedUploadRepository } from '@/application/ports/stagedUploadRepository';
import type { ClockPort, IdGeneratorPort, LoggerPort } from '@/application/ports/systemPorts';
import { ConfirmUploadUseCase } from '@/application/use-cases/admin-media/confirmUpload';
import { PresignUploadUseCase } from '@/application/use-cases/admin-media/presignUpload';
import { SubmitContactMessageUseCase } from '@/application/use-cases/public/submitContactMessage';
import { AppError } from '@/domain/errors/appError';

const SECRETS: AppSecrets = {
  originVerifyCurrent: 'origin-verify-secret-value-1234',
  ipHmacSecret: 'ip-hmac-secret-value-123456',
  turnstileSecretKey: 'ts-secret',
  resendApiKey: 'resend-key',
  ownerNotificationEmail: 'owner@example.com',
  r2AccessKeyId: 'r2-id',
  r2SecretAccessKey: 'r2-secret',
};

const CLOCK: ClockPort = {
  now: () => new Date(1_700_000_000_000),
  nowEpochSec: () => 1_700_000_000,
};

const ID_GEN: IdGeneratorPort = {
  ulid: () => '01J00000000000000000000001',
  uuid: () => '550e8400-e29b-41d4-a716-446655440000',
  randomOpaqueTokenHex: () => 'f'.repeat(64),
  sha256Hex: (v) => `sha256:${v}`,
  hmacSha256Hex: (v) => `hmac:${v}`,
};

describe('SubmitContactMessageUseCase, PresignUploadUseCase e ConfirmUploadUseCase', () => {
  it('SubmitContactMessageUseCase descarta honeypot, envia rawIp ao Turnstile e sobrevive à falha do Resend (RB-06 / EX-09)', async () => {
    const messageRepo: MessageRepository = {
      create: vi.fn(async () => {}),
      updateEmailDelivery: vi.fn(async () => {}),
      listActiveDesc: vi.fn(async () => []),
      findById: vi.fn(async () => null),
      updateReadStatus: vi.fn(async () => null),
      deleteById: vi.fn(async () => true),
    };
    const rateLimitRepo: RateLimitRepository = {
      consumeFixedWindow: vi.fn(async () => ({ allowed: true, retryAfterSec: 0, currentCount: 1 })),
      checkLoginLockout: vi.fn(async () => ({ locked: false, retryAfterSec: 0 })),
      recordLoginFailure: vi.fn(async () => ({ locked: false, retryAfterSec: 0 })),
      resetLoginFailures: vi.fn(async () => {}),
    };
    const antiSpam: AntiSpamVerifierPort = {
      verifyTurnstileToken: vi.fn(async () => true),
    };
    const emailNotifier: EmailNotifierPort = {
      sendContactNotification: vi.fn(async () => {
        throw new AppError('SERVICE_UNAVAILABLE', 'Resend down');
      }),
      sendRecoveryLink: vi.fn(async () => {}),
    };
    const secretsProvider: SecretsProviderPort = { getSecrets: async () => SECRETS };
    const logger: LoggerPort = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };

    const uc = new SubmitContactMessageUseCase(
      messageRepo,
      rateLimitRepo,
      antiSpam,
      emailNotifier,
      secretsProvider,
      CLOCK,
      ID_GEN,
      logger,
    );

    const ipv6Client = {
      rawIp: '2001:0db8:85a3:0000:0000:8a2e:0370:7334',
      rateLimitKeyIp: '2001:0db8:85a3:0000::/64',
    };

    // 1. Honeypot preenchido -> retorno silencioso sem gravar nem chamar Turnstile/Resend
    await uc.execute({
      payload: {
        name: 'Bot',
        email: 'bot@spam.test',
        message: 'Mensagem de spam automática.',
        turnstileToken: 'tok',
        website: 'https://spam.test',
      },
      clientIp: ipv6Client,
    });
    expect(messageRepo.create).not.toHaveBeenCalled();
    expect(antiSpam.verifyTurnstileToken).not.toHaveBeenCalled();

    // 2. Fluxo real com falha do Resend -> grava 'pending', atualiza para 'failed' e ainda confirma sucesso
    const res = await uc.execute({
      payload: {
        name: 'Maria Silva',
        email: 'maria@empresa.com',
        message: 'Olá, gostaria de conversar sobre um projeto.',
        turnstileToken: 'valid-token',
      },
      clientIp: ipv6Client,
    });

    expect(res.id).toBe('01J00000000000000000000001');
    expect(antiSpam.verifyTurnstileToken).toHaveBeenCalledWith(
      'valid-token',
      ipv6Client.rawIp,
    );
    expect(messageRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ emailDeliveryStatus: 'pending' }),
    );
    expect(messageRepo.updateEmailDelivery).toHaveBeenCalledWith(
      '01J00000000000000000000001',
      'failed',
      'SERVICE_UNAVAILABLE',
    );
  });

  it('PresignUploadUseCase bloqueia 413 acima do limite e ConfirmUploadUseCase faz rollback de CV em erro DynamoDB e bloqueia SVG', async () => {
    const mediaStorage: MediaStoragePort = {
      createStagingPresignedPut: vi.fn(async () => ({
        uploadUrl: 'https://r2.test/put',
        requiredHeaders: {},
      })),
      headAndReadPrefixFromStaging: vi.fn(async () => null),
      promoteTmpToVerifiedStaging: vi.fn(async () => {}),
      createStagingPresignedGet: vi.fn(async () => 'https://r2.test/preview'),
      promoteStagingToPublicMedia: vi.fn(async ({ targetKey }) => ({
        publicUrl: `https://media.example.com/${targetKey}`,
      })),
      deleteFromStaging: vi.fn(async () => {}),
      deleteFromPublicMedia: vi.fn(async () => {}),
    };
    const stagedRepo: StagedUploadRepository = {
      save: vi.fn(async () => {}),
      findActiveById: vi.fn(async () => null),
      deleteById: vi.fn(async () => {}),
    };
    const cvRepo: CvRepository = {
      getCurrent: vi.fn(async () => ({
        key: 'cv/old.pdf',
        url: 'https://media.example.com/cv/old.pdf',
        fileName: 'old.pdf',
        sizeBytes: 1000,
        updatedAt: '2026-01-01T00:00:00.000Z',
      })),
      saveCurrent: vi.fn(async () => {}),
      deleteCurrent: vi.fn(async () => {}),
    };
    const cacheInvalidator: CacheInvalidatorPort = {
      invalidateBestEffort: vi.fn(async () => {}),
    };
    const logger: LoggerPort = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };

    const presignUc = new PresignUploadUseCase(mediaStorage, ID_GEN);
    await expect(
      presignUc.execute({ purpose: 'cover', contentLength: 3_000_000 }),
    ).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE', statusCode: 413 });

    const confirmUc = new ConfirmUploadUseCase(
      mediaStorage,
      stagedRepo,
      cvRepo,
      cacheInvalidator,
      CLOCK,
      ID_GEN,
      logger,
    );

    // SVG rejeitado com 415 e objeto tmp/ apagado imediatamente
    vi.mocked(mediaStorage.headAndReadPrefixFromStaging).mockResolvedValueOnce({
      sizeBytes: 64,
      prefix: new TextEncoder().encode('<svg onload="alert(1)"></svg>'),
    });
    await expect(
      confirmUc.execute({
        uploadId: '550e8400-e29b-41d4-a716-446655440000',
        purpose: 'cover',
      }),
    ).rejects.toMatchObject({ code: 'UNSUPPORTED_MEDIA_TYPE', statusCode: 415 });
    expect(mediaStorage.deleteFromStaging).toHaveBeenCalledWith([
      'tmp/550e8400-e29b-41d4-a716-446655440000',
    ]);

    // CV PDF com erro no DynamoDB dispara rollback deleteFromPublicMedia
    vi.mocked(mediaStorage.headAndReadPrefixFromStaging).mockResolvedValueOnce({
      sizeBytes: 2048,
      prefix: new TextEncoder().encode('%PDF-1.7\n'),
    });
    vi.mocked(cvRepo.saveCurrent).mockRejectedValueOnce(
      new AppError('SERVICE_UNAVAILABLE', 'Dynamo down'),
    );
    await expect(
      confirmUc.execute({
        uploadId: '550e8400-e29b-41d4-a716-446655440000',
        purpose: 'cv',
        originalFileName: 'CV Christian.pdf',
      }),
    ).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE', statusCode: 503 });
    expect(mediaStorage.deleteFromPublicMedia).toHaveBeenCalledWith([
      'cv/550e8400-e29b-41d4-a716-446655440000.pdf',
    ]);
  });
});
