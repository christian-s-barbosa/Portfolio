import { createHash, timingSafeEqual } from 'node:crypto';
import { createReadStream, realpathSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type { LoggerPort } from '@/application/ports/systemPorts';
import { getEnv, type AppEnv } from '@/infrastructure/config/env';
import { getSharedSecretsProvider } from '@/infrastructure/config/ssmSecretsProvider';
import { createLogger } from '@/infrastructure/logging/logger';
import { loadCspHashesManifest } from '@/presentation/http/cspBuilder';

export type AstroMiddlewareHandler = (
  req: IncomingMessage,
  res: ServerResponse,
  next?: (err?: unknown) => void,
) => void | Promise<void>;

export interface ServerAppDependencies {
  readonly astroHandler: AstroMiddlewareHandler;
  readonly clientDir: string;
  readonly env: AppEnv;
  readonly secretsProvider: SecretsProviderPort;
  readonly logger: LoggerPort;
}

const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const PROXY_HEADERS = [
  'x-forwarded-for',
  'cloudfront-viewer-address',
  'x-forwarded-proto',
  'x-amzn-trace-id',
] as const;

const MIME_BY_EXT: Readonly<Record<string, string>> = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function getSingleHeader(value: string | string[] | undefined): string | null {
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value) && value.length === 1 && typeof value[0] === 'string') {
    return value[0];
  }
  return null;
}

export function timingSafeSha256Equals(provided: string, expected: string): boolean {
  const providedDigest = createHash('sha256').update(provided, 'utf8').digest();
  const expectedDigest = createHash('sha256').update(expected, 'utf8').digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

export function isLoopbackHealthcheckRequest(req: IncomingMessage): boolean {
  const remoteAddress = req.socket?.remoteAddress;
  if (remoteAddress === undefined || !LOOPBACK_ADDRESSES.has(remoteAddress)) {
    return false;
  }
  for (const headerName of PROXY_HEADERS) {
    if (req.headers[headerName] !== undefined) {
      return false;
    }
  }
  return true;
}

function sendJsonDirect(
  res: ServerResponse,
  statusCode: number,
  body: Record<string, unknown>,
): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload, 'utf8'),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  });
  res.end(payload);
}

function extractRawPathname(rawUrl: string | undefined): string {
  const url = rawUrl ?? '/';
  const queryIndex = url.indexOf('?');
  return queryIndex === -1 ? url : url.slice(0, queryIndex);
}

function resolveMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_BY_EXT[ext] ?? 'application/octet-stream';
}

function normalizePathForContainment(target: string): string {
  return process.platform === 'win32' ? target.toLowerCase() : target;
}

function isWithinDirectory(candidatePath: string, directoryWithSep: string): boolean {
  return normalizePathForContainment(candidatePath).startsWith(
    normalizePathForContainment(directoryWithSep),
  );
}

function resolveCanonicalDir(dirPath: string): string {
  const resolved = path.resolve(dirPath);
  try {
    return realpathSync(resolved);
  } catch {
    return resolved;
  }
}

export function createRequestListener(
  deps: ServerAppDependencies,
): (req: IncomingMessage, res: ServerResponse) => void {
  const canonicalClientDir = resolveCanonicalDir(deps.clientDir);
  const clientDirWithSep = canonicalClientDir.endsWith(path.sep)
    ? canonicalClientDir
    : `${canonicalClientDir}${path.sep}`;
  const astroDirWithSep = `${path.join(canonicalClientDir, '_astro')}${path.sep}`;

  async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const method = (req.method ?? 'GET').toUpperCase();
    const rawPathname = extractRawPathname(req.url);

    // 1. AWS Lambda Web Adapter readiness check (/healthz estritamente loopback sem proxy headers)
    if (
      method === 'GET' &&
      rawPathname === '/healthz' &&
      isLoopbackHealthcheckRequest(req)
    ) {
      sendJsonDirect(res, 200, { status: 'ok' });
      return;
    }

    // 2. Validação de X-Origin-Verify (bypass exclusivo em development/test)
    if (deps.env.NODE_ENV === 'production') {
      let secrets;
      try {
        secrets = await deps.secretsProvider.getSecrets();
      } catch {
        sendJsonDirect(res, 503, {
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Serviço temporariamente indisponível.',
          },
        });
        return;
      }

      const providedHeader = getSingleHeader(req.headers['x-origin-verify']);
      const matchesCurrent =
        providedHeader !== null &&
        timingSafeSha256Equals(providedHeader, secrets.originVerifyCurrent);
      const matchesPrevious =
        providedHeader !== null &&
        secrets.originVerifyPrevious !== undefined &&
        timingSafeSha256Equals(providedHeader, secrets.originVerifyPrevious);

      if (!matchesCurrent && !matchesPrevious) {
        sendJsonDirect(res, 403, {
          error: {
            code: 'ORIGIN_FORBIDDEN',
            message: 'Acesso direto não autorizado.',
          },
        });
        return;
      }
    }

    // 3. Validação estrita de decodificação de URL e bloqueio de null byte / backslash
    if (rawPathname.includes('%00') || rawPathname.includes('\0')) {
      sendJsonDirect(res, 400, {
        error: {
          code: 'BAD_REQUEST',
          message: 'Requisição inválida.',
        },
      });
      return;
    }

    let decodedPathname: string;
    try {
      decodedPathname = decodeURIComponent(rawPathname);
    } catch {
      sendJsonDirect(res, 400, {
        error: {
          code: 'BAD_REQUEST',
          message: 'Requisição inválida.',
        },
      });
      return;
    }

    if (decodedPathname.includes('\0') || decodedPathname.includes('\\')) {
      sendJsonDirect(res, 400, {
        error: {
          code: 'BAD_REQUEST',
          message: 'Requisição inválida.',
        },
      });
      return;
    }

    // 4. Static serving endurecido de dist/client/ (/_astro/* e public/*) sob X-Origin-Verify
    if ((method === 'GET' || method === 'HEAD') && decodedPathname !== '/') {
      const relativePath = decodedPathname.replace(/^\/+/, '');
      const candidatePath = path.resolve(canonicalClientDir, relativePath);

      if (isWithinDirectory(candidatePath, clientDirWithSep)) {
        try {
          const realCandidatePath = await realpath(candidatePath);
          if (isWithinDirectory(realCandidatePath, clientDirWithSep)) {
            const fileStat = await stat(realCandidatePath);
            if (fileStat.isFile()) {
              // Cache-Control baseado no caminho canônico resolvido (bloqueia /_astro/../favicon.svg)
              const isImmutableAsset = isWithinDirectory(realCandidatePath, astroDirWithSep);
              const cacheControl = isImmutableAsset
                ? 'public, max-age=31536000, immutable'
                : 'public, max-age=86400, s-maxage=86400';

              const staticHeaders = {
                'Content-Type': resolveMimeType(realCandidatePath),
                'Content-Length': fileStat.size,
                'Cache-Control': cacheControl,
                'X-Content-Type-Options': 'nosniff',
                'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
              };

              if (method === 'HEAD') {
                res.writeHead(200, staticHeaders);
                res.end();
                return;
              }

              await new Promise<void>((resolve) => {
                const stream = createReadStream(realCandidatePath);
                res.on('close', () => {
                  if (!stream.destroyed) {
                    stream.destroy();
                  }
                });
                stream.once('open', () => {
                  res.writeHead(200, staticHeaders);
                  stream.pipe(res);
                });
                stream.once('end', () => resolve());
                stream.once('close', () => resolve());
                stream.once('error', () => {
                  if (!res.headersSent) {
                    sendJsonDirect(res, 500, {
                      error: {
                        code: 'INTERNAL_ERROR',
                        message: 'Erro ao ler recurso estático.',
                      },
                    });
                  } else {
                    res.destroy();
                  }
                  resolve();
                });
              });
              return;
            }
          }
        } catch {
          // Arquivo não encontrado em dist/client/ -> delega ao handler SSR do Astro
        }
      }
    }

    // 5. Delega ao handler SSR do Astro sem callback `next`, permitindo que 404 passe pelo middleware.ts
    await deps.astroHandler(req, res);
  }

  return (req: IncomingMessage, res: ServerResponse): void => {
    void handleRequest(req, res).catch((err: unknown) => {
      deps.logger.error('server.unhandled_request_error', {
        errorName: err instanceof Error ? err.name : 'UnknownError',
      });
      if (!res.headersSent) {
        sendJsonDirect(res, 500, {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Ocorreu um erro interno inesperado.',
          },
        });
      } else if (!res.writableEnded) {
        res.end();
      }
    });
  };
}

export function createServerApp(deps: ServerAppDependencies): http.Server {
  return http.createServer(createRequestListener(deps));
}

async function startStandaloneServer(): Promise<void> {
  const env = getEnv();
  const logger = createLogger();

  // Fail-fast no boot em production caso csp-hashes.json esteja ausente/corrompido
  if (env.NODE_ENV === 'production') {
    loadCspHashesManifest({
      nodeEnv: env.NODE_ENV,
      isExtractionMode: false,
    });
  }

  const secretsProvider = getSharedSecretsProvider({
    region: env.AWS_REGION,
    parameterName: env.SSM_SECRETS_PARAM_NAME,
    logger,
  });

  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const clientDir = path.resolve(currentDir, '..', 'client');

  // Em produção (dist/server/server.mjs), ./entry.mjs é gerado pelo @astrojs/node (mode: 'middleware')
  const entryModulePath = './entry.mjs';
  const entryMod = (await import(entryModulePath)) as {
    handler: AstroMiddlewareHandler;
  };

  const server = createServerApp({
    astroHandler: entryMod.handler,
    clientDir,
    env,
    secretsProvider,
    logger,
  });

  server.listen(env.PORT, env.HOST, () => {
    logger.info('server.started', {
      host: env.HOST,
      port: env.PORT,
      nodeEnv: env.NODE_ENV,
    });
  });
}

const isMainModule =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  startStandaloneServer().catch((error: unknown) => {
    const logger = createLogger();
    logger.error('server.bootstrap_failed', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    process.exit(1);
  });
}
