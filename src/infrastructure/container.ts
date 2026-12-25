import type { AppSecrets, SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type { LoggerPort } from '@/application/ports/systemPorts';
import { getEnv, type AppEnv } from '@/infrastructure/config/env';
import { getSharedSecretsProvider } from '@/infrastructure/config/ssmSecretsProvider';
import { createLogger } from '@/infrastructure/logging/logger';

export interface AppContainer {
  readonly env: AppEnv;
  readonly logger: LoggerPort;
  readonly secretsProvider: SecretsProviderPort;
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

let cachedContainer: AppContainer | null = null;

export function getContainer(): AppContainer {
  if (cachedContainer !== null) {
    return cachedContainer;
  }

  const env = getEnv();
  const logger = createLogger();
  const stubMode = isCspHashExtractionMode(process.env);

  const secretsProvider: SecretsProviderPort = stubMode
    ? {
        async getSecrets(): Promise<AppSecrets> {
          return STUB_SECRETS;
        },
      }
    : getSharedSecretsProvider({
        region: env.AWS_REGION,
        parameterName: env.SSM_SECRETS_PARAM_NAME,
        logger,
      });

  cachedContainer = {
    env,
    logger,
    secretsProvider,
    isStubMode: stubMode,
  };

  return cachedContainer;
}

export function resetContainerForTests(): void {
  cachedContainer = null;
}
