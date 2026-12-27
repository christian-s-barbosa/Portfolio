import type { AuthRepository } from '@/application/ports/authRepository';
import type { RateLimitRepository } from '@/application/ports/rateLimitRepository';
import type { SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type {
  ClockPort,
  IdGeneratorPort,
  PasswordHasherPort,
} from '@/application/ports/systemPorts';
import { recoveryConfirmSchema } from '@/domain/auth/authSchemas';
import { AppError } from '@/domain/errors/appError';
import type { NormalizedClientIp } from '@/domain/security/ipNormalizer';

const RECOVERY_CONFIRM_LIMIT = 5;
const RECOVERY_CONFIRM_WINDOW_SEC = 15 * 60; // 15 min

export class ConfirmPasswordRecoveryUseCase {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly rateLimitRepository: RateLimitRepository,
    private readonly secretsProvider: SecretsProviderPort,
    private readonly passwordHasher: PasswordHasherPort,
    private readonly clock: ClockPort,
    private readonly idGenerator: IdGeneratorPort,
  ) {}

  async execute(input: {
    readonly payload: unknown;
    readonly clientIp: NormalizedClientIp;
  }): Promise<void> {
    const nowEpochSec = this.clock.nowEpochSec();
    const nowIso = this.clock.now().toISOString();
    const secrets = await this.secretsProvider.getSecrets();
    const ipHmac = this.idGenerator.hmacSha256Hex(
      input.clientIp.rateLimitKeyIp,
      secrets.ipHmacSecret,
    );

    // 1. Rate limit dedicado RL#recovery_confirm (5/15 min por IP)
    const rl = await this.rateLimitRepository.consumeFixedWindow({
      scope: 'recovery_confirm',
      key: ipHmac,
      limit: RECOVERY_CONFIRM_LIMIT,
      windowSec: RECOVERY_CONFIRM_WINDOW_SEC,
      nowEpochSec,
    });

    if (!rl.allowed) {
      throw new AppError(
        'RATE_LIMITED',
        'Muitas tentativas de redefinição. Aguarde antes de tentar novamente.',
        { retryAfterSec: rl.retryAfterSec },
      );
    }

    // 2. Valida formato do token e força mínima da nova senha (>= 12 chars)
    const parsed = recoveryConfirmSchema.safeParse(input.payload);
    if (!parsed.success) {
      const hasRootOrTokenIssue = parsed.error.issues.some(
        (i) => i.path.length === 0 || i.path[0] === 'rawToken',
      );
      if (hasRootOrTokenIssue) {
        throw new AppError('BAD_REQUEST', 'Token de recuperação inválido ou expirado.');
      }
      throw new AppError(
        'VALIDATION_ERROR',
        'A nova senha não atende aos requisitos mínimos.',
        {
          fieldErrors: {
            newPassword: parsed.error.issues.map((i) => i.message),
          },
        },
      );
    }

    const tokenHash = this.idGenerator.sha256Hex(parsed.data.rawToken);

    // 3. Pré-verificação barata GetItem (0,5 RCU) anti-DoS antes de scrypt / TransactWriteItems
    const existingToken = await this.authRepository.findRecoveryToken(tokenHash);
    if (
      existingToken === null ||
      existingToken.used ||
      existingToken.expiresAt <= nowEpochSec
    ) {
      throw new AppError('BAD_REQUEST', 'Token de recuperação inválido ou expirado.');
    }

    // 4. Deriva novo hash scrypt e consome token atomicamente (proteção TOCTOU)
    const { hash, salt } = await this.passwordHasher.hash(parsed.data.newPassword);
    const consumed = await this.authRepository.consumeRecoveryTokenAndUpdatePassword({
      tokenHash,
      nowEpochSec,
      newPasswordHash: hash,
      newPasswordSalt: salt,
      updatedAt: nowIso,
    });

    if (!consumed) {
      throw new AppError('BAD_REQUEST', 'Token de recuperação inválido ou expirado.');
    }

    // 5. Revoga todas as sessões ativas do proprietário após troca bem-sucedida
    await this.authRepository.revokeAllSessions();
  }
}
