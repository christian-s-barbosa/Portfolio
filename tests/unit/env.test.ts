import { describe, expect, it } from 'vitest';
import { parseEnv } from '@/infrastructure/config/env';

const VALID_PROD_ENV = {
  NODE_ENV: 'production',
  PUBLIC_SITE_URL: 'https://portfolio.example.com/',
  MEDIA_PUBLIC_URL: 'https://media.portfolio.example.com/',
  R2_ACCOUNT_ID: 'abcdef1234567890abcdef1234567890',
  RESEND_FROM_EMAIL: 'Portfolio <noreply@portfolio.example.com>',
  TURNSTILE_SITE_KEY: '0x4AAAAAAABBBBBBBBBBBBBB',
  AWS_REGION: 'sa-east-1',
  DYNAMODB_TABLE_NAME: 'portfolio_main',
  SSM_SECRETS_PARAM_NAME: '/portfolio/prod/secrets',
  CLOUDFRONT_DISTRIBUTION_ID: 'E1234567890ABC',
  R2_MEDIA_BUCKET: 'portfolio-media',
  R2_STAGING_BUCKET: 'portfolio-staging',
} as const;

describe('env.ts', () => {
  it('aplica defaults seguros em development/test', () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    expect(env.NODE_ENV).toBe('test');
    expect(env.HOST).toBe('127.0.0.1');
    expect(env.PORT).toBe(8080);
    expect(env.AWS_LWA_READINESS_CHECK_PATH).toBe('/healthz');
    expect(env.PUBLIC_SITE_URL).toBe('http://127.0.0.1:8080');
  });

  it('valida ambiente de produção completo e remove trailing slash das URLs', () => {
    const env = parseEnv(VALID_PROD_ENV);
    expect(env.NODE_ENV).toBe('production');
    expect(env.PUBLIC_SITE_URL).toBe('https://portfolio.example.com');
    expect(env.MEDIA_PUBLIC_URL).toBe('https://media.portfolio.example.com');
  });

  it('falha em production quando variável obrigatória está ausente', () => {
    const { R2_ACCOUNT_ID: _, ...missingR2 } = VALID_PROD_ENV;
    expect(() => parseEnv(missingR2)).toThrow(/obrigatórias ausentes em production/i);
  });

  it('falha em production quando PUBLIC_SITE_URL ou MEDIA_PUBLIC_URL não usa HTTPS', () => {
    expect(() =>
      parseEnv({
        ...VALID_PROD_ENV,
        PUBLIC_SITE_URL: 'http://portfolio.example.com',
      }),
    ).toThrow(/HTTPS em production/i);
  });

  it('rejeita porta inválida, R2_ACCOUNT_ID malformado e protocolos não HTTP(S)', () => {
    expect(() => parseEnv({ NODE_ENV: 'test', PORT: '99999' })).toThrow(/inválida/i);
    expect(() => parseEnv({ NODE_ENV: 'test', R2_ACCOUNT_ID: 'inv@lido!' })).toThrow(/inválida/i);
    expect(() =>
      parseEnv({ NODE_ENV: 'test', PUBLIC_SITE_URL: 'ftp://portfolio.example.com' }),
    ).toThrow(/http: ou https:/i);
  });
});
