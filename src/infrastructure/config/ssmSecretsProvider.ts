import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { z } from 'zod';
import type { AppSecrets, SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type { LoggerPort } from '@/application/ports/systemPorts';
import { AppError } from '@/domain/errors/appError';

const SECRETS_PROVIDER_SYMBOL = Symbol.for('portfolio.secretsProvider');

const appSecretsSchema = z.object({
  originVerifyCurrent: z.string().min(16),
  originVerifyPrevious: z.string().min(16).optional(),
  ipHmacSecret: z.string().min(16),
  turnstileSecretKey: z.string().min(1),
  resendApiKey: z.string().min(1),
  ownerNotificationEmail: z.email(),
  r2AccessKeyId: z.string().min(1),
  r2SecretAccessKey: z.string().min(1),
});

export interface SsmParameterFetcher {
  fetchParameter(parameterName: string): Promise<string | undefined>;
}

export interface SsmSecretsProviderOptions {
  readonly region: string;
  readonly parameterName: string;
  readonly logger: LoggerPort;
  readonly fetcher?: SsmParameterFetcher;
}

function createDefaultSsmFetcher(region: string): SsmParameterFetcher {
  const client = new SSMClient({ region });
  return {
    async fetchParameter(parameterName: string): Promise<string | undefined> {
      const response = await client.send(
        new GetParameterCommand({
          Name: parameterName,
          WithDecryption: true,
        }),
      );
      return response.Parameter?.Value;
    },
  };
}

export class SsmSecretsProvider implements SecretsProviderPort {
  private readonly parameterName: string;
  private readonly logger: LoggerPort;
  private readonly fetcher: SsmParameterFetcher;
  private cached: AppSecrets | null = null;
  private inFlight: Promise<AppSecrets> | null = null;

  constructor(options: SsmSecretsProviderOptions) {
    this.parameterName = options.parameterName;
    this.logger = options.logger;
    this.fetcher = options.fetcher ?? createDefaultSsmFetcher(options.region);
  }

  async getSecrets(): Promise<AppSecrets> {
    if (this.cached !== null) {
      return this.cached;
    }

    if (this.inFlight !== null) {
      return this.inFlight;
    }

    this.inFlight = this.loadAndValidate()
      .then((secrets) => {
        this.cached = secrets;
        return secrets;
      })
      .finally(() => {
        this.inFlight = null;
      });

    return this.inFlight;
  }

  private async loadAndValidate(): Promise<AppSecrets> {
    let rawValue: string | undefined;
    try {
      rawValue = await this.fetcher.fetchParameter(this.parameterName);
    } catch (error: unknown) {
      this.logger.error('ssm.secrets.fetch_failed', {
        parameterName: this.parameterName,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'Serviço temporariamente indisponível.',
        { cause: error },
      );
    }

    if (rawValue === undefined || rawValue.trim().length === 0) {
      this.logger.error('ssm.secrets.empty_parameter', {
        parameterName: this.parameterName,
      });
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'Serviço temporariamente indisponível.',
      );
    }

    let decoded: unknown;
    try {
      decoded = JSON.parse(rawValue);
    } catch (error: unknown) {
      this.logger.error('ssm.secrets.invalid_json', {
        parameterName: this.parameterName,
      });
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'Serviço temporariamente indisponível.',
        { cause: error },
      );
    }

    const parsed = appSecretsSchema.safeParse(decoded);
    if (!parsed.success) {
      this.logger.error('ssm.secrets.schema_invalid', {
        parameterName: this.parameterName,
        invalidFieldCount: parsed.error.issues.length,
      });
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'Serviço temporariamente indisponível.',
      );
    }

    const data = parsed.data;
    const secrets: AppSecrets = {
      originVerifyCurrent: data.originVerifyCurrent,
      ...(data.originVerifyPrevious !== undefined
        ? { originVerifyPrevious: data.originVerifyPrevious }
        : {}),
      ipHmacSecret: data.ipHmacSecret,
      turnstileSecretKey: data.turnstileSecretKey,
      resendApiKey: data.resendApiKey,
      ownerNotificationEmail: data.ownerNotificationEmail,
      r2AccessKeyId: data.r2AccessKeyId,
      r2SecretAccessKey: data.r2SecretAccessKey,
    };

    return secrets;
  }
}

type GlobalWithSecretsProvider = typeof globalThis & {
  [SECRETS_PROVIDER_SYMBOL]?: SecretsProviderPort;
};

/**
 * Compartilha exatamente 1 instância do provider de segredos entre server.mjs e entry.mjs
 * no mesmo processo Node.js, garantindo estritamente 1 GetParameter SSM por cold start.
 */
export function getSharedSecretsProvider(
  options: SsmSecretsProviderOptions,
): SecretsProviderPort {
  const g = globalThis as GlobalWithSecretsProvider;
  if (g[SECRETS_PROVIDER_SYMBOL] === undefined) {
    g[SECRETS_PROVIDER_SYMBOL] = new SsmSecretsProvider(options);
  }
  return g[SECRETS_PROVIDER_SYMBOL];
}

export function resetSharedSecretsProviderForTests(): void {
  const g = globalThis as GlobalWithSecretsProvider;
  delete g[SECRETS_PROVIDER_SYMBOL];
}
