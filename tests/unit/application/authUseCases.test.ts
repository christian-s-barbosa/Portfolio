import { describe, expect, it, vi } from 'vitest';
import type { AuthRepository } from '@/application/ports/authRepository';
import type { EmailNotifierPort } from '@/application/ports/emailNotifierPort';
import type { RateLimitRepository } from '@/application/ports/rateLimitRepository';
import type { AppSecrets, SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type {
  ClockPort,
  IdGeneratorPort,
  LoggerPort,
  PasswordHasherPort,
} from '@/application/ports/systemPorts';
import { ConfirmPasswordRecoveryUseCase } from '@/application/use-cases/auth/confirmPasswordRecovery';
import { LoginAdminUseCase } from '@/application/use-cases/auth/loginAdmin';
import { LogoutAdminUseCase } from '@/application/use-cases/auth/logoutAdmin';
import { RequestPasswordRecoveryUseCase } from '@/application/use-cases/auth/requestPasswordRecovery';
import { ValidateAdminSessionUseCase } from '@/application/use-cases/auth/validateAdminSession';
import type { AdminSession, OwnerCredential } from '@/domain/auth/authTypes';

const SECRETS: AppSecrets = {
  originVerifyCurrent: 'origin-verify-secret-value-1234',
  ipHmacSecret: 'ip-hmac-secret-value-123456',
  turnstileSecretKey: 'ts-secret',
  resendApiKey: 'resend-key',
  ownerNotificationEmail: 'owner@example.com',
  r2AccessKeyId: 'r2-id',
  r2SecretAccessKey: 'r2-secret',
};

const OWNER_CRED: OwnerCredential = {
  email: 'owner@example.com',
  passwordHash: 'a'.repeat(128),
  passwordSalt: 'b'.repeat(32),
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const CLIENT_IP = { rawIp: '203.0.113.10', rateLimitKeyIp: '203.0.113.10' };

function makeMocks(nowEpochSec = 1_700_000_000) {
  const authRepo: AuthRepository = {
    getOwnerCredential: vi.fn(async () => OWNER_CRED),
    createSession: vi.fn(async () => {}),
    findSession: vi.fn(async () => null),
    touchSessionIdle: vi.fn(async () => {}),
    deleteSession: vi.fn(async () => {}),
    revokeAllSessions: vi.fn(async () => {}),
    createRecoveryToken: vi.fn(async () => {}),
    findRecoveryToken: vi.fn(async () => null),
    consumeRecoveryTokenAndUpdatePassword: vi.fn(async () => true),
  };

  const rateLimitRepo: RateLimitRepository = {
    consumeFixedWindow: vi.fn(async () => ({ allowed: true, retryAfterSec: 0, currentCount: 1 })),
    checkLoginLockout: vi.fn(async () => ({ locked: false, retryAfterSec: 0 })),
    recordLoginFailure: vi.fn(async () => ({ locked: false, retryAfterSec: 0 })),
    resetLoginFailures: vi.fn(async () => {}),
  };

  const emailNotifier: EmailNotifierPort = {
    sendContactNotification: vi.fn(async () => {}),
    sendRecoveryLink: vi.fn(async () => {}),
  };

  const secretsProvider: SecretsProviderPort = {
    getSecrets: vi.fn(async () => SECRETS),
  };

  const passwordHasher: PasswordHasherPort = {
    hash: vi.fn(async () => ({ hash: 'c'.repeat(128), salt: 'd'.repeat(32) })),
    verify: vi.fn(async () => true),
  };

  const clock: ClockPort = {
    now: () => new Date(nowEpochSec * 1000),
    nowEpochSec: () => nowEpochSec,
  };

  const idGenerator: IdGeneratorPort = {
    ulid: () => '01J00000000000000000000001',
    uuid: () => '550e8400-e29b-41d4-a716-446655440000',
    randomOpaqueTokenHex: () => 'f'.repeat(64),
    sha256Hex: (v) => `sha256:${v}`,
    hmacSha256Hex: (v) => `hmac:${v}`,
  };

  const logger: LoggerPort = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };

  return {
    authRepo,
    rateLimitRepo,
    emailNotifier,
    secretsProvider,
    passwordHasher,
    clock,
    idGenerator,
    logger,
  };
}

describe('application/use-cases/auth/*', () => {
  it('LoginAdminUseCase verifica lockout do IP ANTES do teto global anti-DoS e executa scrypt dummy em e-mail divergente', async () => {
    const m = makeMocks();
    vi.mocked(m.rateLimitRepo.checkLoginLockout).mockResolvedValueOnce({
      locked: true,
      retryAfterSec: 420,
    });

    const uc = new LoginAdminUseCase(
      m.authRepo,
      m.rateLimitRepo,
      m.secretsProvider,
      m.passwordHasher,
      m.clock,
      m.idGenerator,
    );

    await expect(
      uc.execute({
        payload: { email: 'owner@example.com', password: 'wrong' },
        clientIp: CLIENT_IP,
      }),
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', statusCode: 429, retryAfterSec: 420 });

    // IP bloqueado NÃO pode consumir RL#login#global
    expect(m.rateLimitRepo.consumeFixedWindow).not.toHaveBeenCalled();

    // E-mail divergente ainda executa verify dummy (tempo constante) e registra falha
    await expect(
      uc.execute({
        payload: { email: 'outro@example.com', password: 'wrong' },
        clientIp: CLIENT_IP,
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED', statusCode: 401 });
    expect(m.passwordHasher.verify).toHaveBeenCalledTimes(1);
    expect(m.rateLimitRepo.recordLoginFailure).toHaveBeenCalledTimes(1);

    // Login válido reseta lockout e cria sessão 24h/2h
    const result = await uc.execute({
      payload: { email: 'OWNER@example.com', password: 'correct' },
      clientIp: CLIENT_IP,
    });
    expect(result.rawSessionToken).toBe('f'.repeat(64));
    expect(m.rateLimitRepo.resetLoginFailures).toHaveBeenCalledTimes(1);
    expect(m.authRepo.createSession).toHaveBeenCalledTimes(1);
  });

  it('ValidateAdminSessionUseCase valida expiração em código e respeita debounce de 5 min', async () => {
    const now = 1_700_000_000;
    const m = makeMocks(now);
    const uc = new ValidateAdminSessionUseCase(m.authRepo, m.clock, m.idGenerator);

    // Expirada por inatividade
    const expiredSession: AdminSession = {
      tokenHash: 'sha256:tok',
      createdAt: new Date((now - 8000) * 1000).toISOString(),
      lastActivityAt: new Date((now - 8000) * 1000).toISOString(),
      absoluteExpiresAt: now + 50_000,
      idleExpiresAt: now - 10,
      expiresAt: now + 50_000,
    };
    vi.mocked(m.authRepo.findSession).mockResolvedValueOnce(expiredSession);
    await expect(uc.execute({ rawSessionToken: 'tok' })).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
      statusCode: 401,
    });

    // Ativa com última atividade há 60s (< 300s debounce) -> não toca DynamoDB
    const freshSession: AdminSession = {
      ...expiredSession,
      lastActivityAt: new Date((now - 60) * 1000).toISOString(),
      idleExpiresAt: now + 7000,
    };
    vi.mocked(m.authRepo.findSession).mockResolvedValueOnce(freshSession);
    await uc.execute({ rawSessionToken: 'tok' });
    expect(m.authRepo.touchSessionIdle).not.toHaveBeenCalled();

    // Ativa com última atividade há 400s (>= 300s debounce) -> renova idleExpiresAt
    const staleActivitySession: AdminSession = {
      ...expiredSession,
      lastActivityAt: new Date((now - 400) * 1000).toISOString(),
      idleExpiresAt: now + 6800,
    };
    vi.mocked(m.authRepo.findSession).mockResolvedValueOnce(staleActivitySession);
    await uc.execute({ rawSessionToken: 'tok' });
    expect(m.authRepo.touchSessionIdle).toHaveBeenCalledTimes(1);
  });

  it('LogoutAdminUseCase é idempotente com ou sem cookie', async () => {
    const m = makeMocks();
    const uc = new LogoutAdminUseCase(m.authRepo, m.idGenerator);
    await uc.execute({ rawSessionToken: null });
    expect(m.authRepo.deleteSession).not.toHaveBeenCalled();

    await uc.execute({ rawSessionToken: 'abc' });
    expect(m.authRepo.deleteSession).toHaveBeenCalledWith('sha256:abc');
  });

  it('RequestPasswordRecoveryUseCase consome RL IP e global ANTES de checar e-mail (EX-03)', async () => {
    const m = makeMocks();
    const uc = new RequestPasswordRecoveryUseCase(
      m.authRepo,
      m.rateLimitRepo,
      m.emailNotifier,
      m.secretsProvider,
      m.clock,
      m.idGenerator,
      m.logger,
      'https://portfolio.example.com',
    );

    // E-mail inexistente ainda consome ambos os rate limits, mas não cria token nem chama Resend
    await uc.execute({
      payload: { email: 'desconhecido@example.com' },
      clientIp: CLIENT_IP,
    });
    expect(m.rateLimitRepo.consumeFixedWindow).toHaveBeenCalledTimes(2);
    expect(m.authRepo.createRecoveryToken).not.toHaveBeenCalled();
    expect(m.emailNotifier.sendRecoveryLink).not.toHaveBeenCalled();

    // E-mail do proprietário cria token e dispara link
    await uc.execute({
      payload: { email: 'owner@example.com' },
      clientIp: CLIENT_IP,
    });
    expect(m.authRepo.createRecoveryToken).toHaveBeenCalledTimes(1);
    expect(m.emailNotifier.sendRecoveryLink).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'owner@example.com',
        recoveryUrl: `https://portfolio.example.com/admin/recuperar?token=${'f'.repeat(64)}`,
      }),
    );
  });

  it('ConfirmPasswordRecoveryUseCase faz pré-checagem GetItem anti-DoS antes de scrypt/TransactWrite e revoga sessões no sucesso', async () => {
    const now = 1_700_000_000;
    const m = makeMocks(now);
    const uc = new ConfirmPasswordRecoveryUseCase(
      m.authRepo,
      m.rateLimitRepo,
      m.secretsProvider,
      m.passwordHasher,
      m.clock,
      m.idGenerator,
    );

    // Token ausente -> 400 sem rodar scrypt nem transação nem revogar sessões
    vi.mocked(m.authRepo.findRecoveryToken).mockResolvedValueOnce(null);
    await expect(
      uc.execute({
        payload: { rawToken: 'a'.repeat(64), newPassword: 'nova-senha-super-segura' },
        clientIp: CLIENT_IP,
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', statusCode: 400 });

    expect(m.rateLimitRepo.consumeFixedWindow).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'recovery_confirm', limit: 5, windowSec: 900 }),
    );
    expect(m.passwordHasher.hash).not.toHaveBeenCalled();
    expect(m.authRepo.consumeRecoveryTokenAndUpdatePassword).not.toHaveBeenCalled();
    expect(m.authRepo.revokeAllSessions).not.toHaveBeenCalled();

    // Token válido -> scrypt + consumo atômico + revogação de todas as sessões
    vi.mocked(m.authRepo.findRecoveryToken).mockResolvedValueOnce({
      tokenHash: `sha256:${'a'.repeat(64)}`,
      used: false,
      createdAt: new Date((now - 60) * 1000).toISOString(),
      expiresAt: now + 1740,
    });
    await uc.execute({
      payload: { rawToken: 'a'.repeat(64), newPassword: 'nova-senha-super-segura' },
      clientIp: CLIENT_IP,
    });
    expect(m.passwordHasher.hash).toHaveBeenCalledTimes(1);
    expect(m.authRepo.consumeRecoveryTokenAndUpdatePassword).toHaveBeenCalledTimes(1);
    expect(m.authRepo.revokeAllSessions).toHaveBeenCalledTimes(1);
  });
});
