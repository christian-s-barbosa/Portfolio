import type { AuthRepository } from '@/application/ports/authRepository';
import type { RateLimitRepository } from '@/application/ports/rateLimitRepository';
import type { SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type {
  ClockPort,
  IdGeneratorPort,
  PasswordHasherPort,
} from '@/application/ports/systemPorts';
import { loginInputSchema } from '@/domain/auth/authSchemas';
import {
  ADMIN_SESSION_ABSOLUTE_TTL_SEC,
  ADMIN_SESSION_IDLE_TTL_SEC,
  type AdminSession,
} from '@/domain/auth/authTypes';
import { AppError } from '@/domain/errors/appError';
import type { NormalizedClientIp } from '@/domain/security/ipNormalizer';

const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_LOCK_DURATION_SEC = 15 * 60; // 15 min
const LOGIN_GLOBAL_LIMIT = 25;
const LOGIN_GLOBAL_WINDOW_SEC = 15 * 60; // 15 min

// Hash/salt fictícios fixos (64 bytes / 16 bytes hex) para tempo constante quando credencial ausente
const DUMMY_PASSWORD_HASH = '0'.repeat(128);
const DUMMY_PASSWORD_SALT = '0'.repeat(32);

export interface LoginAdminCommand {
  readonly payload: unknown;
  readonly clientIp: NormalizedClientIp;
}

export interface LoginAdminResult {
  readonly rawSessionToken: string;
  readonly expiresInSec: number;
}

export class LoginAdminUseCase {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly rateLimitRepository: RateLimitRepository,
    private readonly secretsProvider: SecretsProviderPort,
    private readonly passwordHasher: PasswordHasherPort,
    private readonly clock: ClockPort,
    private readonly idGenerator: IdGeneratorPort,
  ) {}

  async execute(command: LoginAdminCommand): Promise<LoginAdminResult> {
    const parsed = loginInputSchema.safeParse(command.payload);
    if (!parsed.success) {
      throw new AppError('UNAUTHENTICATED', 'Credenciais inválidas.');
    }

    const nowEpochSec = this.clock.nowEpochSec();
    const nowIso = this.clock.now().toISOString();
    const secrets = await this.secretsProvider.getSecrets();
    const ipHmac = this.idGenerator.hmacSha256Hex(
      command.clientIp.rateLimitKeyIp,
      secrets.ipHmacSecret,
    );

    // 1. Precedência estrita anti-DoS: checa lockout do IP ANTES de consumir RL#login#global
    const lockout = await this.rateLimitRepository.checkLoginLockout(ipHmac, nowEpochSec);
    if (lockout.locked) {
      throw new AppError(
        'RATE_LIMITED',
        'Muitas tentativas inválidas. Aguarde antes de tentar novamente.',
        { retryAfterSec: lockout.retryAfterSec },
      );
    }

    // 2. Teto global secundário somente para IPs não bloqueados
    const globalRl = await this.rateLimitRepository.consumeFixedWindow({
      scope: 'login_global',
      key: 'global',
      limit: LOGIN_GLOBAL_LIMIT,
      windowSec: LOGIN_GLOBAL_WINDOW_SEC,
      nowEpochSec,
    });

    if (!globalRl.allowed) {
      throw new AppError(
        'RATE_LIMITED',
        'Muitas tentativas de autenticação no momento. Tente novamente mais tarde.',
        { retryAfterSec: globalRl.retryAfterSec },
      );
    }

    // 3. Verificação em tempo constante
    const credential = await this.authRepository.getOwnerCredential();
    const emailMatches =
      credential !== null &&
      credential.email.trim().toLowerCase() === parsed.data.email;

    if (!emailMatches || credential === null) {
      await this.passwordHasher.verify(
        parsed.data.password,
        DUMMY_PASSWORD_HASH,
        DUMMY_PASSWORD_SALT,
      );
      await this.rateLimitRepository.recordLoginFailure(
        ipHmac,
        LOGIN_MAX_ATTEMPTS,
        LOGIN_LOCK_DURATION_SEC,
        nowEpochSec,
      );
      throw new AppError('UNAUTHENTICATED', 'Credenciais inválidas.');
    }

    const passwordValid = await this.passwordHasher.verify(
      parsed.data.password,
      credential.passwordHash,
      credential.passwordSalt,
    );

    if (!passwordValid) {
      await this.rateLimitRepository.recordLoginFailure(
        ipHmac,
        LOGIN_MAX_ATTEMPTS,
        LOGIN_LOCK_DURATION_SEC,
        nowEpochSec,
      );
      throw new AppError('UNAUTHENTICATED', 'Credenciais inválidas.');
    }

    await this.rateLimitRepository.resetLoginFailures(ipHmac);

    const rawSessionToken = this.idGenerator.randomOpaqueTokenHex(32);
    const tokenHash = this.idGenerator.sha256Hex(rawSessionToken);
    const absoluteExpiresAt = nowEpochSec + ADMIN_SESSION_ABSOLUTE_TTL_SEC;
    const idleExpiresAt = Math.min(
      nowEpochSec + ADMIN_SESSION_IDLE_TTL_SEC,
      absoluteExpiresAt,
    );

    const session: AdminSession = {
      tokenHash,
      createdAt: nowIso,
      lastActivityAt: nowIso,
      absoluteExpiresAt,
      idleExpiresAt,
      expiresAt: absoluteExpiresAt,
    };

    await this.authRepository.createSession(session);

    return {
      rawSessionToken,
      expiresInSec: ADMIN_SESSION_ABSOLUTE_TTL_SEC,
    };
  }
}
