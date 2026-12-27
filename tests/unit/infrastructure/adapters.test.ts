import type { CloudFrontClient } from '@aws-sdk/client-cloudfront';
import { CopyObjectCommand, GetObjectCommand, HeadObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { describe, expect, it, vi } from 'vitest';
import type { AppSecrets, SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type { LoggerPort } from '@/application/ports/systemPorts';
import { CloudFrontInvalidator } from '@/infrastructure/cdn/cloudfrontInvalidator';
import { dynamoKeys } from '@/infrastructure/dynamodb/keyBuilder';
import { ResendEmailNotifier } from '@/infrastructure/email/resendEmailNotifier';
import { CryptoIdGenerator } from '@/infrastructure/security/cryptoIdGenerator';
import { ScryptPasswordHasher } from '@/infrastructure/security/scryptPasswordHasher';
import { TurnstileVerifier } from '@/infrastructure/security/turnstileVerifier';
import { R2MediaStorage } from '@/infrastructure/storage/r2MediaStorage';

const SECRETS: AppSecrets = {
  originVerifyCurrent: 'origin-verify-secret-value-1234',
  ipHmacSecret: 'ip-hmac-secret-value-123456',
  turnstileSecretKey: 'ts-secret',
  resendApiKey: 'resend-test-key',
  ownerNotificationEmail: 'owner@example.com',
  r2AccessKeyId: 'r2-id',
  r2SecretAccessKey: 'r2-secret',
};

const SECRETS_PROVIDER: SecretsProviderPort = { getSecrets: async () => SECRETS };

function makeLogger(): LoggerPort {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
}

describe('infrastructure adapters (keyBuilder, scrypt, ULID, Resend, Turnstile, R2, CloudFront)', () => {
  it('keyBuilder gera exatamente o esquema Single-Table da Fase 3', () => {
    expect(dynamoKeys.project('01A')).toEqual({ PK: 'PROJECT#01A', SK: 'META' });
    expect(dynamoKeys.slugLock('meu-slug')).toEqual({ PK: 'SLUG#meu-slug', SK: 'LOCK' });
    expect(dynamoKeys.stagedUpload('u1')).toEqual({ PK: 'STAGED_UPLOAD#u1', SK: 'META' });
    expect(dynamoKeys.cvCurrent()).toEqual({ PK: 'CONFIG#CV', SK: 'CURRENT' });
    expect(dynamoKeys.inboxMessage('01M')).toEqual({ PK: 'INBOX', SK: 'MSG#01M' });
    expect(dynamoKeys.ownerCredential()).toEqual({ PK: 'AUTH#OWNER', SK: 'CREDENTIAL' });
    expect(dynamoKeys.session('h1')).toEqual({ PK: 'SESSIONS#OWNER', SK: 'SESSION#h1' });
    expect(dynamoKeys.recoveryToken('r1')).toEqual({ PK: 'RECOVERY#r1', SK: 'META' });
    expect(dynamoKeys.rateLimit('contact', 'k1')).toEqual({ PK: 'RL#contact#k1', SK: 'STATE' });
    expect(dynamoKeys.rateLimit('login_global', 'global')).toEqual({
      PK: 'RL#login#global',
      SK: 'STATE',
    });
    expect(dynamoKeys.rateLimit('recovery_ip', 'ip1')).toEqual({
      PK: 'RL#recovery#ip1',
      SK: 'STATE',
    });
    expect(dynamoKeys.rateLimit('recovery_global', 'global')).toEqual({
      PK: 'RL#recovery#global',
      SK: 'STATE',
    });
  });

  it('ScryptPasswordHasher deriva e valida senhas corretamente e rejeita hashes malformados', async () => {
    const hasher = new ScryptPasswordHasher();
    const { hash, salt } = await hasher.hash('MinhaSenhaForte2026!');

    expect(hash).toHaveLength(128);
    expect(salt).toHaveLength(32);
    expect(await hasher.verify('MinhaSenhaForte2026!', hash, salt)).toBe(true);
    expect(await hasher.verify('OutraSenhaErrada!', hash, salt)).toBe(false);
    expect(await hasher.verify('x', 'nao-hex', salt)).toBe(false);
  });

  it('CryptoIdGenerator gera ULIDs monotônicos válidos, UUIDv4, tokens 64-hex e SHA-256/HMAC', () => {
    const gen = new CryptoIdGenerator();
    const ulids = Array.from({ length: 10 }, () => gen.ulid());

    for (let i = 0; i < ulids.length; i += 1) {
      expect(ulids[i]).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
      if (i > 0) {
        expect(ulids[i]! > ulids[i - 1]!).toBe(true);
      }
    }

    expect(gen.uuid()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(gen.randomOpaqueTokenHex()).toMatch(/^[a-f0-9]{64}$/);
    expect(gen.sha256Hex('abc')).toHaveLength(64);
    expect(gen.hmacSha256Hex('ip', 'secret')).toHaveLength(64);
  });

  it('ResendEmailNotifier escapa HTML do remetente/mensagem e envia RESEND_FROM_EMAIL', async () => {
    let capturedBody = '';
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      capturedBody = String(init?.body ?? '');
      return new Response(JSON.stringify({ id: 'email-1' }), { status: 200 });
    }) as unknown as typeof fetch;

    const notifier = new ResendEmailNotifier({
      fromEmail: 'Portfolio <noreply@example.com>',
      secretsProvider: SECRETS_PROVIDER,
      fetchFn: fetchMock,
    });

    await notifier.sendContactNotification({
      to: 'owner@example.com',
      fromName: '<b>Invasor</b>',
      replyTo: 'user@example.com',
      message: '<script>alert(1)</script>\nLinha 2',
      receivedAt: '2026-06-15T12:00:00.000Z',
    });

    const parsed = JSON.parse(capturedBody) as { from: string; html: string };
    expect(parsed.from).toBe('Portfolio <noreply@example.com>');
    expect(parsed.html).not.toContain('<script>');
    expect(parsed.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('TurnstileVerifier envia rawIp e falha fechado em erro HTTP/rede', async () => {
    const fetchOk = vi.fn(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 }),
    ) as unknown as typeof fetch;
    const verifier = new TurnstileVerifier({
      secretsProvider: SECRETS_PROVIDER,
      logger: makeLogger(),
      fetchFn: fetchOk,
    });

    expect(await verifier.verifyTurnstileToken('tok', '2001:0db8::1')).toBe(true);

    const fetchDown = vi.fn(async () => {
      throw new Error('ECONNRESET');
    }) as unknown as typeof fetch;
    const verifierDown = new TurnstileVerifier({
      secretsProvider: SECRETS_PROVIDER,
      logger: makeLogger(),
      fetchFn: fetchDown,
    });
    expect(await verifierDown.verifyTurnstileToken('tok', '127.0.0.1')).toBe(false);
  });

  it('R2MediaStorage evita 416 Range em arquivo vazio e usa MetadataDirective REPLACE na promoção', async () => {
    const sendMock = vi.fn(async (cmd: unknown) => {
      if (cmd instanceof HeadObjectCommand) {
        return { ContentLength: 0 };
      }
      if (cmd instanceof CopyObjectCommand) {
        return {};
      }
      throw new Error('Unexpected command');
    });

    const storage = new R2MediaStorage({
      accountId: 'acc1234567890',
      stagingBucket: 'portfolio-staging',
      mediaBucket: 'portfolio-media',
      mediaPublicUrl: 'https://media.example.com/',
      secretsProvider: SECRETS_PROVIDER,
      s3ClientOverride: { send: sendMock } as unknown as S3Client,
    });

    const emptyRes = await storage.headAndReadPrefixFromStaging('tmp/empty', 4096);
    expect(emptyRes).toEqual({ sizeBytes: 0, prefix: new Uint8Array(0) });
    // Garante que GetObjectCommand NÃO foi chamado em arquivo 0 bytes
    expect(sendMock.mock.calls.some(([cmd]) => cmd instanceof GetObjectCommand)).toBe(false);

    const promoted = await storage.promoteStagingToPublicMedia({
      sourceBucket: 'staging',
      sourceKey: 'verified/u1.webp',
      targetKey: 'projects/01P/img.webp',
      contentType: 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable',
    });
    expect(promoted.publicUrl).toBe('https://media.example.com/projects/01P/img.webp');

    const copyCall = sendMock.mock.calls.find(([cmd]) => cmd instanceof CopyObjectCommand)?.[0] as
      | CopyObjectCommand
      | undefined;
    expect(copyCall?.input.MetadataDirective).toBe('REPLACE');
    expect(copyCall?.input.ContentType).toBe('image/webp');
  });

  it('R2MediaStorage gera URL presigned PUT com S3Client real sem checksum CRC32 e assinando content-length;host', async () => {
    const storage = new R2MediaStorage({
      accountId: 'acc1234567890',
      stagingBucket: 'portfolio-staging',
      mediaBucket: 'portfolio-media',
      mediaPublicUrl: 'https://media.example.com',
      secretsProvider: SECRETS_PROVIDER,
    });

    const result = await storage.createStagingPresignedPut({
      tmpKey: 'tmp/upload-123',
      contentLength: 123_456,
      expiresInSec: 300,
    });

    expect(result.requiredHeaders).toEqual({});

    const parsed = new URL(result.uploadUrl);
    expect(parsed.origin).toBe('https://acc1234567890.r2.cloudflarestorage.com');
    expect(parsed.pathname).toBe('/portfolio-staging/tmp/upload-123');
    expect(parsed.searchParams.get('X-Amz-SignedHeaders')).toBe('content-length;host');
    expect(result.uploadUrl).toContain('X-Amz-SignedHeaders=content-length%3Bhost');
    expect(parsed.searchParams.has('x-amz-checksum-crc32')).toBe(false);
    expect(parsed.searchParams.has('x-amz-sdk-checksum-algorithm')).toBe(false);
    expect(parsed.searchParams.get('X-Amz-Expires')).toBe('300');
  });

  it('CloudFrontInvalidator nunca lança erro fatal em falha transitória (best-effort)', async () => {
    const logger = makeLogger();
    const invalidator = new CloudFrontInvalidator({
      distributionId: 'E1234567890',
      logger,
      idGenerator: new CryptoIdGenerator(),
      clientOverride: {
        send: vi.fn(async () => {
          throw new Error('Throttling');
        }),
      } as unknown as CloudFrontClient,
    });

    await expect(invalidator.invalidateBestEffort(['/', '/projetos*'])).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      'cdn.invalidation.failed',
      expect.objectContaining({ pathCount: 2 }),
    );
  });
});
