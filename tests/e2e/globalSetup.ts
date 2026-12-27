import { spawn } from 'node:child_process';
import path from 'node:path';

const E2E_PORT = 4399;
const E2E_BASE_URL = `http://127.0.0.1:${E2E_PORT}`;

async function waitForHealthz(timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${E2E_BASE_URL}/healthz`);
      if (res.status === 200) {
        return;
      }
    } catch {
      // Servidor ainda iniciando
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Servidor E2E não respondeu /healthz em ${timeoutMs}ms.`);
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  const serverScript = path.resolve(process.cwd(), 'dist', 'server', 'server.mjs');
  const child = spawn(process.execPath, [serverScript], {
    stdio: 'pipe',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      E2E_IN_MEMORY_MODE: '1',
      HOST: '127.0.0.1',
      PORT: String(E2E_PORT),
      PUBLIC_SITE_URL: E2E_BASE_URL,
      MEDIA_PUBLIC_URL: E2E_BASE_URL,
      R2_ACCOUNT_ID: '00000000000000000000000000000000',
      TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
      E2E_ADMIN_EMAIL: 'owner@e2e.test',
      E2E_ADMIN_PASSWORD: 'E2eTestPassword#2026!',
    },
  });

  let stderrBuf = '';
  child.stderr?.on('data', (chunk: Buffer) => {
    stderrBuf += chunk.toString('utf8');
  });

  try {
    await waitForHealthz(20_000);
  } catch (error) {
    child.kill();
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\nstderr: ${stderrBuf}`,
    );
  }

  return async () => {
    if (child.exitCode === null && !child.killed) {
      child.kill();
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 1500);
        child.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
  };
}
