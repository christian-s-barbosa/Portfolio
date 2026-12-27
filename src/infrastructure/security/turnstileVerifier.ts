import type { AntiSpamVerifierPort } from '@/application/ports/antiSpamVerifierPort';
import type { SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type { LoggerPort } from '@/application/ports/systemPorts';

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TURNSTILE_TIMEOUT_MS = 5_000;

export interface TurnstileVerifierOptions {
  readonly secretsProvider: SecretsProviderPort;
  readonly logger: LoggerPort;
  readonly fetchFn?: typeof fetch;
}

export class TurnstileVerifier implements AntiSpamVerifierPort {
  private readonly secretsProvider: SecretsProviderPort;
  private readonly logger: LoggerPort;
  private readonly fetchFn: typeof fetch;

  constructor(options: TurnstileVerifierOptions) {
    this.secretsProvider = options.secretsProvider;
    this.logger = options.logger;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async verifyTurnstileToken(token: string, rawClientIp: string): Promise<boolean> {
    const secrets = await this.secretsProvider.getSecrets();

    const body = new URLSearchParams({
      secret: secrets.turnstileSecretKey,
      response: token,
      remoteip: rawClientIp,
    });

    try {
      const response = await this.fetchFn(TURNSTILE_VERIFY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
        signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS),
      });

      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        this.logger.warn('turnstile.verify.http_error', {
          statusCode: response.status,
        });
        return false;
      }

      const data = (await response.json()) as { success?: unknown };
      return data.success === true;
    } catch (error: unknown) {
      this.logger.warn('turnstile.verify.network_error', {
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
      return false;
    }
  }
}
