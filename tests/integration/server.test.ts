import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppSecrets, SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type { LoggerPort } from '@/application/ports/systemPorts';
import { AppError } from '@/domain/errors/appError';
import { parseEnv } from '@/infrastructure/config/env';
import {
  createServerApp,
  isLoopbackHealthcheckRequest,
  timingSafeSha256Equals,
} from '@/server/server';

const PROD_ENV = parseEnv({
  NODE_ENV: 'production',
  PUBLIC_SITE_URL: 'https://portfolio.example.com',
  MEDIA_PUBLIC_URL: 'https://media.portfolio.example.com',
  R2_ACCOUNT_ID: 'abcdef1234567890abcdef1234567890',
  RESEND_FROM_EMAIL: 'Portfolio <noreply@portfolio.example.com>',
  TURNSTILE_SITE_KEY: '0x4AAAAAAABBBBBBBBBBBBBB',
  AWS_REGION: 'sa-east-1',
  DYNAMODB_TABLE_NAME: 'portfolio_main',
  SSM_SECRETS_PARAM_NAME: '/portfolio/prod/secrets',
  CLOUDFRONT_DISTRIBUTION_ID: 'E1234567890ABC',
  R2_MEDIA_BUCKET: 'portfolio-media',
  R2_STAGING_BUCKET: 'portfolio-staging',
});

const SECRETS: AppSecrets = {
  originVerifyCurrent: 'origin-verify-current-secret-32chars',
  originVerifyPrevious: 'origin-verify-previous-secret-32chars',
  ipHmacSecret: 'ip-hmac-secret-1234567890',
  turnstileSecretKey: 'ts-secret',
  resendApiKey: 'resend-placeholder',
  ownerNotificationEmail: 'owner@example.com',
  r2AccessKeyId: 'r2-id',
  r2SecretAccessKey: 'r2-secret',
};

function createNoopLogger(): LoggerPort {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

interface RawHttpResult {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

function rawRequest(
  port: number,
  method: string,
  rawPath: string,
  headers: Record<string, string> = {},
): Promise<RawHttpResult> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        method,
        path: rawPath,
        headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

describe('server.ts (integração HTTP)', () => {
  const servers: http.Server[] = [];
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const server of servers.splice(0)) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  async function startTestServer(options?: {
    secretsProvider?: SecretsProviderPort;
    env?: ReturnType<typeof parseEnv>;
  }) {
    const rootDir = mkdtempSync(path.join(tmpdir(), 'portfolio-srv-'));
    tempDirs.push(rootDir);

    const clientDir = path.join(rootDir, 'client');
    mkdirSync(path.join(clientDir, '_astro'), { recursive: true });
    writeFileSync(path.join(clientDir, '_astro', 'bundle.js'), 'console.log("ok");', 'utf8');
    writeFileSync(path.join(clientDir, 'favicon.svg'), '<svg></svg>', 'utf8');
    writeFileSync(path.join(rootDir, 'secret-outside.txt'), 'TOP_SECRET', 'utf8');

    const getSecrets = vi.fn(async () => SECRETS);
    const secretsProvider: SecretsProviderPort = options?.secretsProvider ?? { getSecrets };

    const astroHandler = vi.fn((req: http.IncomingMessage, res: http.ServerResponse) => {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`astro:${req.url}`);
    });

    const server = createServerApp({
      astroHandler,
      clientDir,
      env: options?.env ?? PROD_ENV,
      secretsProvider,
      logger: createNoopLogger(),
    });
    servers.push(server);

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const { port } = server.address() as AddressInfo;

    return { port, rootDir, clientDir, getSecrets, astroHandler };
  }

  it('valida isLoopbackHealthcheckRequest para IPv4/IPv6 loopback, externo e undefined', () => {
    const fakeReq = (remoteAddress?: string, headers: http.IncomingHttpHeaders = {}) =>
      ({
        socket: { remoteAddress },
        headers,
      }) as unknown as http.IncomingMessage;

    expect(isLoopbackHealthcheckRequest(fakeReq('127.0.0.1'))).toBe(true);
    expect(isLoopbackHealthcheckRequest(fakeReq('::1'))).toBe(true);
    expect(isLoopbackHealthcheckRequest(fakeReq('::ffff:127.0.0.1'))).toBe(true);
    expect(isLoopbackHealthcheckRequest(fakeReq('203.0.113.10'))).toBe(false);
    expect(isLoopbackHealthcheckRequest(fakeReq(undefined))).toBe(false);
    expect(
      isLoopbackHealthcheckRequest(fakeReq('127.0.0.1', { 'x-amzn-trace-id': 'Root=1-abc' })),
    ).toBe(false);
  });

  it('compara digests SHA-256 em tempo constante sem RangeError para comprimentos distintos', () => {
    expect(timingSafeSha256Equals('abc', 'abc')).toBe(true);
    expect(timingSafeSha256Equals('short', 'much-longer-secret-string')).toBe(false);
    expect(timingSafeSha256Equals('', 'non-empty')).toBe(false);
  });

  it('responde 200 em GET /healthz local sem tocar SSM e bloqueia com 403 se houver cabeçalho de proxy', async () => {
    const { port, getSecrets } = await startTestServer();

    const localHealth = await rawRequest(port, 'GET', '/healthz');
    expect(localHealth.status).toBe(200);
    expect(JSON.parse(localHealth.body)).toEqual({ status: 'ok' });
    expect(localHealth.headers['cache-control']).toBe('no-store');
    expect(localHealth.headers['x-content-type-options']).toBe('nosniff');
    expect(localHealth.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(getSecrets).not.toHaveBeenCalled();

    for (const proxyHeader of [
      'x-forwarded-for',
      'cloudfront-viewer-address',
      'x-forwarded-proto',
      'x-amzn-trace-id',
    ]) {
      const proxied = await rawRequest(port, 'GET', '/healthz', {
        [proxyHeader]: '203.0.113.10:12345',
      });
      expect(proxied.status).toBe(403);
      expect(proxied.headers['cache-control']).toBe('no-store');
      expect(proxied.headers['x-robots-tag']).toBe('noindex, nofollow');
    }
  });

  it('valida X-Origin-Verify (current, previous, inválido 403 e falha SSM 503)', async () => {
    const { port } = await startTestServer();

    const missing = await rawRequest(port, 'GET', '/');
    expect(missing.status).toBe(403);
    expect(JSON.parse(missing.body)).toMatchObject({
      error: { code: 'ORIGIN_FORBIDDEN' },
    });

    const wrongLen = await rawRequest(port, 'GET', '/', {
      'x-origin-verify': 'x',
    });
    expect(wrongLen.status).toBe(403);

    const okCurrent = await rawRequest(port, 'GET', '/', {
      'x-origin-verify': SECRETS.originVerifyCurrent,
    });
    expect(okCurrent.status).toBe(200);
    expect(okCurrent.body).toBe('astro:/');

    const okPrevious = await rawRequest(port, 'GET', '/projetos', {
      'x-origin-verify': SECRETS.originVerifyPrevious!,
    });
    expect(okPrevious.status).toBe(200);
    expect(okPrevious.body).toBe('astro:/projetos');

    const failing = await startTestServer({
      secretsProvider: {
        getSecrets: async () => {
          throw new AppError('SERVICE_UNAVAILABLE', 'SSM indisponível');
        },
      },
    });
    const ssmDown = await rawRequest(failing.port, 'GET', '/', {
      'x-origin-verify': SECRETS.originVerifyCurrent,
    });
    expect(ssmDown.status).toBe(503);
    expect(ssmDown.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(ssmDown.body)).toMatchObject({
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
  });

  it('serve /_astro/* imutável e public/* com 86400 somente sob X-Origin-Verify, e bloqueia path traversal/URI inválida/null byte', async () => {
    const { port, astroHandler } = await startTestServer();

    // Estático bloqueado sem X-Origin-Verify
    const blockedAsset = await rawRequest(port, 'GET', '/_astro/bundle.js');
    expect(blockedAsset.status).toBe(403);

    // /_astro/* com cache immutable + nosniff
    const astroAsset = await rawRequest(port, 'GET', '/_astro/bundle.js', {
      'x-origin-verify': SECRETS.originVerifyCurrent,
    });
    expect(astroAsset.status).toBe(200);
    expect(astroAsset.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(astroAsset.headers['x-content-type-options']).toBe('nosniff');
    expect(astroAsset.body).toBe('console.log("ok");');

    // public/* com max-age=86400, s-maxage=86400 + HEAD sem body
    const publicAsset = await rawRequest(port, 'HEAD', '/favicon.svg', {
      'x-origin-verify': SECRETS.originVerifyCurrent,
    });
    expect(publicAsset.status).toBe(200);
    expect(publicAsset.headers['cache-control']).toBe('public, max-age=86400, s-maxage=86400');
    expect(publicAsset.headers['x-content-type-options']).toBe('nosniff');
    expect(publicAsset.body).toBe('');

    // URI malformada -> 400
    const badUri = await rawRequest(port, 'GET', '/%E0%A4%A', {
      'x-origin-verify': SECRETS.originVerifyCurrent,
    });
    expect(badUri.status).toBe(400);
    expect(badUri.headers['cache-control']).toBe('no-store');

    // Null byte -> 400
    const nullByte = await rawRequest(port, 'GET', '/favicon.svg%00.png', {
      'x-origin-verify': SECRETS.originVerifyCurrent,
    });
    expect(nullByte.status).toBe(400);

    // Backslash codificado (%5c) -> 400
    const backslash = await rawRequest(port, 'GET', '/_astro%5cbundle.js', {
      'x-origin-verify': SECRETS.originVerifyCurrent,
    });
    expect(backslash.status).toBe(400);

    // Cache-Control spoofing: /_astro/../favicon.svg resolve para favicon.svg (NÃO immutable!)
    const dotDotAsset = await rawRequest(port, 'GET', '/_astro/%2e%2e/favicon.svg', {
      'x-origin-verify': SECRETS.originVerifyCurrent,
    });
    expect(dotDotAsset.status).toBe(200);
    expect(dotDotAsset.headers['cache-control']).toBe('public, max-age=86400, s-maxage=86400');

    // Barra dupla //_astro/bundle.js continua recebendo immutable pelo caminho canônico
    const doubleSlashAstro = await rawRequest(port, 'GET', '//_astro/bundle.js', {
      'x-origin-verify': SECRETS.originVerifyCurrent,
    });
    expect(doubleSlashAstro.status).toBe(200);
    expect(doubleSlashAstro.headers['cache-control']).toBe('public, max-age=31536000, immutable');

    // POST /healthz não é tratado como readiness check -> cai no X-Origin-Verify (403)
    const postHealthz = await rawRequest(port, 'POST', '/healthz');
    expect(postHealthz.status).toBe(403);

    // Path traversal jamais lê arquivo fora de clientDir
    const traversal = await rawRequest(port, 'GET', '/%2e%2e/secret-outside.txt', {
      'x-origin-verify': SECRETS.originVerifyCurrent,
    });
    expect(traversal.body).not.toContain('TOP_SECRET');
    expect(astroHandler).toHaveBeenCalled();
  });

  it('bloqueia symlink dentro de clientDir apontando para fora e permite bypass de X-Origin-Verify apenas em development/test', async () => {
    const { port, rootDir, clientDir } = await startTestServer();
    const symlinkTarget = path.join(rootDir, 'secret-outside.txt');
    const symlinkPath = path.join(clientDir, 'leak.txt');

    let symlinkCreated = false;
    try {
      symlinkSync(symlinkTarget, symlinkPath);
      symlinkCreated = true;
    } catch {
      // Ambientes Windows sem Developer Mode/Admin podem recusar symlinkSync (EPERM)
    }

    if (symlinkCreated) {
      const leakAttempt = await rawRequest(port, 'GET', '/leak.txt', {
        'x-origin-verify': SECRETS.originVerifyCurrent,
      });
      expect(leakAttempt.body).not.toContain('TOP_SECRET');
    }

    const devServer = await startTestServer({
      env: parseEnv({ NODE_ENV: 'development' }),
    });
    const devRes = await rawRequest(devServer.port, 'GET', '/');
    expect(devRes.status).toBe(200);
    expect(devRes.body).toBe('astro:/');
  });
});
