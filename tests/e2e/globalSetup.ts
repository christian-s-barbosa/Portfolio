import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { FullConfig } from '@playwright/test';

const E2E_PORT = 4399;
const BASE_PREFIX = '/Portfolio';

const MIME_BY_EXT: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
  '.json': 'application/json; charset=utf-8',
};

function resolveStaticFile(distDir: string, rawPath: string): { filePath: string; status: number } {
  const withoutQuery = rawPath.split('?')[0] ?? '/';
  let relative = withoutQuery;

  if (relative === BASE_PREFIX || relative.startsWith(`${BASE_PREFIX}/`)) {
    relative = relative.slice(BASE_PREFIX.length) || '/';
  } else {
    return { filePath: path.join(distDir, '404.html'), status: 404 };
  }

  const decoded = decodeURIComponent(relative).replace(/^\/+/, '');
  const candidates =
    decoded.length === 0
      ? [path.join(distDir, 'index.html')]
      : [
          path.join(distDir, decoded),
          path.join(distDir, decoded, 'index.html'),
          path.join(distDir, `${decoded}.html`),
        ];

  for (const candidate of candidates) {
    const resolved = path.resolve(candidate);
    if (!resolved.startsWith(path.resolve(distDir))) {
      continue;
    }
    if (existsSync(resolved) && statSync(resolved).isFile()) {
      return { filePath: resolved, status: 200 };
    }
  }

  return { filePath: path.join(distDir, '404.html'), status: 404 };
}

export default async function globalSetup(_config: FullConfig): Promise<() => Promise<void>> {
  const distDir = path.resolve(process.cwd(), 'dist');
  const indexPath = path.join(distDir, 'index.html');

  if (!existsSync(indexPath)) {
    throw new Error(
      `[e2e globalSetup] dist/index.html não encontrado em ${indexPath}. Execute "npm run build" antes de "npm run test:e2e".`,
    );
  }

  const server = http.createServer((req, res) => {
    const { filePath, status } = resolveStaticFile(distDir, req.url ?? '/');
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_BY_EXT[ext] ?? 'application/octet-stream';

    res.writeHead(status, { 'Content-Type': contentType });
    createReadStream(filePath).pipe(res);
  });

  await new Promise<void>((resolve) => {
    server.listen(E2E_PORT, '127.0.0.1', () => resolve());
  });

  return async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  };
}
