import type { AuthRepository } from '@/application/ports/authRepository';
import type { EmailNotifierPort } from '@/application/ports/emailNotifierPort';
import type { RateLimitRepository } from '@/application/ports/rateLimitRepository';
import type { SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type {
  ClockPort,
  IdGeneratorPort,
  LoggerPort,
} from '@/application/ports/systemPorts';
import { recoveryRequestSchema } from '@/domain/auth/authSchemas';
import { RECOVERY_TOKEN_TTL_SEC } from '@/domain/auth/authTypes';
import { AppError } from '@/domain/errors/appError';
import type { NormalizedClientIp } from '@/domain/security/ipNormalizer';

const RECOVERY_LIMIT_PER_HOUR = 3;
const RECOVERY_WINDOW_SEC = 3600;

export class RequestPasswordRecoveryUseCase {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly rateLimitRepository: RateLimitRepository,
    private readonly emailNotifier: EmailNotifierPort,
    private readonly secretsProvider: SecretsProviderPort,
    private readonly clock: ClockPort,
    private readonly idGenerator: IdGeneratorPort,
    private readonly logger: LoggerPort,
    private readonly publicSiteUrl: string,
  ) {}

  async execute(input: {
    readonly payload: unknown;
    readonly clientIp: NormalizedClientIp;
  }): Promise<void> {
    const parsed = recoveryRequestSchema.safeParse(input.payload);
    if (!parsed.success) {
      throw new AppError('VALIDATION_ERROR', 'Informe um endereço de e-mail válido.', {
        fieldErrors: { email: ['Informe um endereço de e-mail válido.'] },
      });
    }

    const nowEpochSec = this.clock.nowEpochSec();
    const nowIso = this.clock.now().toISOString();
    const secrets = await this.secretsProvider.getSecrets();
    const ipHmac = this.idGenerator.hmacSha256Hex(
      input.clientIp.rateLimitKeyIp,
      secrets.ipHmacSecret,
    );

    // Incrementa AMBOS incondicionalmente ANTES da checagem de e-mail (elimina oráculo de enumeração EX-03)
    const [ipRl, globalRl] = await Promise.all([
      this.rateLimitRepository.consumeFixedWindow({
        scope: 'recovery_ip',
        key: ipHmac,
        limit: RECOVERY_LIMIT_PER_HOUR,
        windowSec: RECOVERY_WINDOW_SEC,
        nowEpochSec,
      }),
      this.rateLimitRepository.consumeFixedWindow({
        scope: 'recovery_global',
        key: 'global',
        limit: RECOVERY_LIMIT_PER_HOUR,
        windowSec: RECOVERY_WINDOW_SEC,
        nowEpochSec,
      }),
    ]);

    if (!ipRl.allowed || !globalRl.allowed) {
      const retryAfterSec = Math.max(
        ipRl.allowed ? 0 : ipRl.retryAfterSec,
        globalRl.allowed ? 0 : globalRl.retryAfterSec,
      );
      throw new AppError(
        'RATE_LIMITED',
        'Muitas solicitações de recuperação. Aguarde antes de tentar novamente.',
        { retryAfterSec },
      );
    }

    const credential = await this.authRepository.getOwnerCredential();
    if (
      credential === null ||
      credential.email.trim().toLowerCase() !== parsed.data.email
    ) {
      return;
    }

    const rawToken = this.idGenerator.randomOpaqueTokenHex(32);
    const tokenHash = this.idGenerator.sha256Hex(rawToken);

    await this.authRepository.createRecoveryToken({
      tokenHash,
      used: false,
      createdAt: nowIso,
      expiresAt: nowEpochSec + RECOVERY_TOKEN_TTL_SEC,
    });

    const baseUrl = this.publicSiteUrl.replace(/\/+$/, '');
    const recoveryUrl = `${baseUrl}/admin/recuperar?token=${rawToken}`;

    try {
      await this.emailNotifier.sendRecoveryLink({
        to: credential.email,
        recoveryUrl,
        expiresInMinutes: Math.round(RECOVERY_TOKEN_TTL_SEC / 60),
      });
    } catch (error: unknown) {
      // Não vaza estado da conta nem derruba resposta genérica; registra apenas evento operacional sem PII
      this.logger.error('auth.recovery.email_failed', {
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }
  }
}
