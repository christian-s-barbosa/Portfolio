import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LoggerPort } from '@/application/ports/systemPorts';
import { AppError } from '@/domain/errors/appError';
import {
  getSharedSecretsProvider,
  resetSharedSecretsProviderForTests,
  SsmSecretsProvider,
} from '@/infrastructure/config/ssmSecretsProvider';

const VALID_SECRETS_JSON = JSON.stringify({
  originVerifyCurrent: 'current-secret-value-1234567890',
  originVerifyPrevious: 'previous-secret-value-1234567890',
  ipHmacSecret: 'hmac-secret-value-1234567890',
  turnstileSecretKey: 'turnstile-secret',
  resendApiKey: 'resend-key-placeholder',
  ownerNotificationEmail: 'owner@example.com',
  r2AccessKeyId: 'r2-key-id',
  r2SecretAccessKey: 'r2-secret-key',
});

function createNoopLogger(): LoggerPort {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

describe('ssmSecretsProvider.ts', () => {
  afterEach(() => {
    resetSharedSecretsProviderForTests();
  });

  it('executa apenas 1 chamada SSM mesmo sob requisições concorrentes e em cache subsequente', async () => {
    const fetchParameter = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return VALID_SECRETS_JSON;
    });

    const provider = new SsmSecretsProvider({
      region: 'sa-east-1',
      parameterName: '/portfolio/prod/secrets',
      logger: createNoopLogger(),
      fetcher: { fetchParameter },
    });

    const [first, second, third] = await Promise.all([
      provider.getSecrets(),
      provider.getSecrets(),
      provider.getSecrets(),
    ]);
    const fourth = await provider.getSecrets();

    expect(fetchParameter).toHaveBeenCalledTimes(1);
    expect(first).toEqual(second);
    expect(third).toEqual(fourth);
    expect(first.originVerifyPrevious).toBe('previous-secret-value-1234567890');
  });

  it('compartilha exatamente 1 singleton via Symbol.for no globalThis', async () => {
    const fetchParameter = vi.fn(async () => VALID_SECRETS_JSON);
    const logger = createNoopLogger();

    const p1 = getSharedSecretsProvider({
      region: 'sa-east-1',
      parameterName: '/portfolio/prod/secrets',
      logger,
      fetcher: { fetchParameter },
    });
    const p2 = getSharedSecretsProvider({
      region: 'sa-east-1',
      parameterName: '/portfolio/prod/secrets',
      logger,
      fetcher: { fetchParameter: vi.fn() },
    });

    expect(p1).toBe(p2);
    await p1.getSecrets();
    await p2.getSecrets();
    expect(fetchParameter).toHaveBeenCalledTimes(1);
  });

  it('lança SERVICE_UNAVAILABLE (503) em falha transitória do SSM e permite retentativa posterior', async () => {
    const fetchParameter = vi
      .fn<() => Promise<string | undefined>>()
      .mockRejectedValueOnce(new Error('ThrottlingException'))
      .mockResolvedValueOnce(VALID_SECRETS_JSON);

    const provider = new SsmSecretsProvider({
      region: 'sa-east-1',
      parameterName: '/portfolio/prod/secrets',
      logger: createNoopLogger(),
      fetcher: { fetchParameter },
    });

    await expect(provider.getSecrets()).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      statusCode: 503,
    });

    const recovered = await provider.getSecrets();
    expect(recovered.originVerifyCurrent).toBe('current-secret-value-1234567890');
    expect(fetchParameter).toHaveBeenCalledTimes(2);
  });

  it('lança AppError SERVICE_UNAVAILABLE para JSON inválido ou schema incompleto', async () => {
    const badJsonProvider = new SsmSecretsProvider({
      region: 'sa-east-1',
      parameterName: '/portfolio/prod/secrets',
      logger: createNoopLogger(),
      fetcher: { fetchParameter: async () => '{not-json' },
    });

    await expect(badJsonProvider.getSecrets()).rejects.toBeInstanceOf(AppError);

    const badSchemaProvider = new SsmSecretsProvider({
      region: 'sa-east-1',
      parameterName: '/portfolio/prod/secrets',
      logger: createNoopLogger(),
      fetcher: { fetchParameter: async () => JSON.stringify({ originVerifyCurrent: 'short' }) },
    });

    await expect(badSchemaProvider.getSecrets()).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      statusCode: 503,
    });
  });
});
