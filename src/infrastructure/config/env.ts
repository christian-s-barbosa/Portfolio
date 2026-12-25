import { z } from 'zod';

export type NodeEnv = 'development' | 'test' | 'production';

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).optional(),
  HOST: z.string().trim().min(1).optional(),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  AWS_LWA_READINESS_CHECK_PATH: z.string().trim().startsWith('/').optional(),
  AWS_LWA_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  PUBLIC_SITE_URL: z.string().trim().pipe(z.url()).optional(),
  MEDIA_PUBLIC_URL: z.string().trim().pipe(z.url()).optional(),
  R2_ACCOUNT_ID: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{8,64}$/i, 'R2_ACCOUNT_ID inválido')
    .optional(),
  RESEND_FROM_EMAIL: z
    .string()
    .trim()
    .regex(
      /^(?:[^<>@\r\n]+<\s*[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+\s*>|[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)$/,
      'RESEND_FROM_EMAIL deve ser um endereço de e-mail válido ou "Nome <email@dominio>"',
    )
    .optional(),
  TURNSTILE_SITE_KEY: z.string().trim().min(1).optional(),
  AWS_REGION: z.string().trim().min(2).optional(),
  DYNAMODB_TABLE_NAME: z.string().trim().min(1).optional(),
  SSM_SECRETS_PARAM_NAME: z.string().trim().startsWith('/').optional(),
  CLOUDFRONT_DISTRIBUTION_ID: z.string().trim().min(1).optional(),
  R2_MEDIA_BUCKET: z.string().trim().min(1).optional(),
  R2_STAGING_BUCKET: z.string().trim().min(1).optional(),
});

export interface AppEnv {
  readonly NODE_ENV: NodeEnv;
  readonly HOST: string;
  readonly PORT: number;
  readonly AWS_LWA_READINESS_CHECK_PATH: string;
  readonly AWS_LWA_PORT: number;
  readonly PUBLIC_SITE_URL: string;
  readonly MEDIA_PUBLIC_URL: string;
  readonly R2_ACCOUNT_ID: string;
  readonly RESEND_FROM_EMAIL: string;
  readonly TURNSTILE_SITE_KEY: string;
  readonly AWS_REGION: string;
  readonly DYNAMODB_TABLE_NAME: string;
  readonly SSM_SECRETS_PARAM_NAME: string;
  readonly CLOUDFRONT_DISTRIBUTION_ID: string;
  readonly R2_MEDIA_BUCKET: string;
  readonly R2_STAGING_BUCKET: string;
}

const REQUIRED_IN_PRODUCTION: readonly (keyof Omit<
  AppEnv,
  'NODE_ENV' | 'HOST' | 'PORT' | 'AWS_LWA_READINESS_CHECK_PATH' | 'AWS_LWA_PORT'
>)[] = [
  'PUBLIC_SITE_URL',
  'MEDIA_PUBLIC_URL',
  'R2_ACCOUNT_ID',
  'RESEND_FROM_EMAIL',
  'TURNSTILE_SITE_KEY',
  'AWS_REGION',
  'DYNAMODB_TABLE_NAME',
  'SSM_SECRETS_PARAM_NAME',
  'CLOUDFRONT_DISTRIBUTION_ID',
  'R2_MEDIA_BUCKET',
  'R2_STAGING_BUCKET',
];

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

export function parseEnv(source: Readonly<Record<string, string | undefined>> = process.env): AppEnv {
  const parsed = rawEnvSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuração de ambiente inválida: ${details}`);
  }

  const data = parsed.data;
  const nodeEnv: NodeEnv = data.NODE_ENV ?? 'development';

  const checkHttpProtocol = (url: string, label: string): void => {
    const protocol = new URL(url).protocol;
    if (protocol !== 'http:' && protocol !== 'https:') {
      throw new Error(`${label} deve usar protocolo http: ou https:.`);
    }
  };

  if (data.PUBLIC_SITE_URL !== undefined) {
    checkHttpProtocol(data.PUBLIC_SITE_URL, 'PUBLIC_SITE_URL');
  }
  if (data.MEDIA_PUBLIC_URL !== undefined) {
    checkHttpProtocol(data.MEDIA_PUBLIC_URL, 'MEDIA_PUBLIC_URL');
  }

  if (nodeEnv === 'production') {
    const missing = REQUIRED_IN_PRODUCTION.filter((key) => {
      const val = data[key];
      return val === undefined || val.length === 0;
    });
    if (missing.length > 0) {
      throw new Error(
        `Variáveis de ambiente obrigatórias ausentes em production: ${missing.join(', ')}`,
      );
    }

    const siteProtocol = new URL(data.PUBLIC_SITE_URL!).protocol;
    const mediaProtocol = new URL(data.MEDIA_PUBLIC_URL!).protocol;
    if (siteProtocol !== 'https:' || mediaProtocol !== 'https:') {
      throw new Error(
        'PUBLIC_SITE_URL e MEDIA_PUBLIC_URL devem usar HTTPS em production.',
      );
    }
  }

  return {
    NODE_ENV: nodeEnv,
    HOST: data.HOST ?? '127.0.0.1',
    PORT: data.PORT ?? 8080,
    AWS_LWA_READINESS_CHECK_PATH: data.AWS_LWA_READINESS_CHECK_PATH ?? '/healthz',
    AWS_LWA_PORT: data.AWS_LWA_PORT ?? 8080,
    PUBLIC_SITE_URL: stripTrailingSlash(data.PUBLIC_SITE_URL ?? 'http://127.0.0.1:8080'),
    MEDIA_PUBLIC_URL: stripTrailingSlash(data.MEDIA_PUBLIC_URL ?? 'https://media.example.test'),
    R2_ACCOUNT_ID: data.R2_ACCOUNT_ID ?? '00000000000000000000000000000000',
    RESEND_FROM_EMAIL: data.RESEND_FROM_EMAIL ?? 'Portfolio <noreply@example.test>',
    TURNSTILE_SITE_KEY: data.TURNSTILE_SITE_KEY ?? '1x00000000000000000000AA',
    AWS_REGION: data.AWS_REGION ?? 'sa-east-1',
    DYNAMODB_TABLE_NAME: data.DYNAMODB_TABLE_NAME ?? 'portfolio_main',
    SSM_SECRETS_PARAM_NAME: data.SSM_SECRETS_PARAM_NAME ?? '/portfolio/dev/secrets',
    CLOUDFRONT_DISTRIBUTION_ID: data.CLOUDFRONT_DISTRIBUTION_ID ?? 'E0000000000000',
    R2_MEDIA_BUCKET: data.R2_MEDIA_BUCKET ?? 'portfolio-media',
    R2_STAGING_BUCKET: data.R2_STAGING_BUCKET ?? 'portfolio-staging',
  };
}

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv === null) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}

export function resetEnvCacheForTests(): void {
  cachedEnv = null;
}
