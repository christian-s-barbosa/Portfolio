import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';

export const MAX_LAMBDA_DIRECT_ZIP_BYTES = 50 * 1024 * 1024; // 50 MB limite de upload direto na Lambda (sem S3)

const RUN_SH_SCRIPT = `#!/bin/sh
set -eu
exec node /var/task/dist/server/server.mjs
`;

// Banner ESM para compatibilidade com dependências CJS empacotadas pelo esbuild (ex.: sanitize-html, react, send)
const ESM_CJS_SHIM_BANNER =
  "import { createRequire as __lambdaCreateRequire } from 'node:module'; const require = __lambdaCreateRequire(import.meta.url);";

export function assertZipWithinBudget(sizeBytes: number): void {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    throw new Error('[build-lambda-zip] Arquivo ZIP gerado está vazio ou inválido.');
  }
  if (sizeBytes >= MAX_LAMBDA_DIRECT_ZIP_BYTES) {
    const mb = (sizeBytes / (1024 * 1024)).toFixed(2);
    throw new Error(
      `[build-lambda-zip] ZIP excedeu o limite de 50 MB para upload direto na Lambda (${mb} MB).`,
    );
  }
}

/**
 * Garante permissão Unix executável (0100755 / -rwxr-xr-x) no Central Directory do ZIP
 * para o entrypoint `run.sh`, corrigindo builds feitos no Windows NTFS onde tar/zip gravam 0666.
 */
export function patchZipEntryUnixMode(
  zipBuffer: Buffer,
  entryName: string,
  unixMode = 0o100755,
): { readonly buffer: Buffer; readonly patchedCount: number } {
  const out = Buffer.from(zipBuffer);
  // Localiza End of Central Directory (EOCD: 0x06054b50) a partir do fim do arquivo
  let eocdOffset = -1;
  const minOffset = Math.max(0, out.length - 65_557);
  for (let i = out.length - 22; i >= minOffset; i -= 1) {
    if (out.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('[build-lambda-zip] Assinatura EOCD inválida no arquivo ZIP.');
  }

  const cdEntries = out.readUInt16LE(eocdOffset + 10);
  const cdOffset = out.readUInt32LE(eocdOffset + 16);
  let cursor = cdOffset;
  let patchedCount = 0;

  for (let idx = 0; idx < cdEntries; idx += 1) {
    if (cursor + 46 > out.length || out.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error('[build-lambda-zip] Entrada corrompida no Central Directory do ZIP.');
    }

    const nameLen = out.readUInt16LE(cursor + 28);
    const extraLen = out.readUInt16LE(cursor + 30);
    const commentLen = out.readUInt16LE(cursor + 32);
    const rawName = out.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    const normalizedName = rawName.replace(/^\.\//, '');

    if (normalizedName === entryName) {
      // Version Made By high byte = 3 (Unix) preservando low byte (versão spec)
      const versionLow = out.readUInt8(cursor + 4);
      out.writeUInt8(versionLow, cursor + 4);
      out.writeUInt8(3, cursor + 5);
      // External File Attributes: bits 16..31 = modo POSIX Unix (ex.: 0o100755)
      out.writeUInt32LE(((unixMode & 0xffff) << 16) >>> 0, cursor + 38);
      patchedCount += 1;
    }

    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return { buffer: out, patchedCount };
}

export function readZipEntryUnixMode(zipBuffer: Buffer, entryName: string): number | null {
  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBuffer.length - 65_557);
  for (let i = zipBuffer.length - 22; i >= minOffset; i -= 1) {
    if (zipBuffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    return null;
  }

  const cdEntries = zipBuffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuffer.readUInt32LE(eocdOffset + 16);
  let cursor = cdOffset;

  for (let idx = 0; idx < cdEntries; idx += 1) {
    if (cursor + 46 > zipBuffer.length || zipBuffer.readUInt32LE(cursor) !== 0x02014b50) {
      return null;
    }
    const nameLen = zipBuffer.readUInt16LE(cursor + 28);
    const extraLen = zipBuffer.readUInt16LE(cursor + 30);
    const commentLen = zipBuffer.readUInt16LE(cursor + 32);
    const rawName = zipBuffer.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    const normalizedName = rawName.replace(/^\.\//, '');

    if (normalizedName === entryName) {
      const madeByHost = zipBuffer.readUInt8(cursor + 5);
      if (madeByHost !== 3) {
        return null;
      }
      return (zipBuffer.readUInt32LE(cursor + 38) >>> 16) & 0xffff;
    }

    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return null;
}

function createZipArchive(stageDir: string, outZipPath: string): void {
  if (process.platform === 'win32') {
    // tar.exe (bsdtar nativo do Windows 10/11) cria ZIP padrão com barras `/` compatíveis com Lambda Linux
    execFileSync('tar.exe', ['-a', '-c', '-f', outZipPath, '-C', stageDir, '.'], {
      stdio: 'inherit',
    });
    return;
  }

  execFileSync('zip', ['-qr', outZipPath, '.'], {
    cwd: stageDir,
    stdio: 'inherit',
  });
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const distDir = path.join(rootDir, 'dist');
  const entryMjs = path.join(distDir, 'server', 'entry.mjs');
  const cspManifest = path.join(distDir, 'server', 'csp-hashes.json');

  // Confirma que `npm run build` já foi executado
  await stat(entryMjs);
  await stat(cspManifest);

  const stageDir = path.join(rootDir, '.lambda-stage');
  const stageServerDir = path.join(stageDir, 'dist', 'server');
  const outZipPath = path.join(distDir, 'lambda-package.zip');

  await rm(stageDir, { recursive: true, force: true });
  await rm(outZipPath, { force: true });
  await mkdir(stageServerDir, { recursive: true });

  try {
    // 1. Empacota src/server/server.ts (com @aws-sdk/client-ssm embutido) + dist/server/entry.mjs (com todas as deps de runtime puras JS)
    // Eliminando 295 pacotes de node_modules do ZIP -> ~2-4 MB (< 50 MB) e cold start mínimo na Lambda arm64
    await esbuild({
      entryPoints: [path.join(rootDir, 'src', 'server', 'server.ts')],
      bundle: true,
      minify: true,
      platform: 'node',
      format: 'esm',
      target: 'node22',
      outfile: path.join(stageServerDir, 'server.mjs'),
      external: ['./entry.mjs'],
      banner: { js: ESM_CJS_SHIM_BANNER },
    });

    await esbuild({
      entryPoints: [entryMjs],
      bundle: true,
      minify: true,
      platform: 'node',
      format: 'esm',
      target: 'node22',
      outfile: path.join(stageServerDir, 'entry.mjs'),
      banner: { js: ESM_CJS_SHIM_BANNER },
    });

    // 2. Copia manifesto CSP determinístico e assets públicos estáticos (/_astro/*, favicon.svg)
    await cp(cspManifest, path.join(stageServerDir, 'csp-hashes.json'));
    await cp(path.join(distDir, 'client'), path.join(stageDir, 'dist', 'client'), {
      recursive: true,
    });
    await writeFile(
      path.join(stageDir, 'package.json'),
      `${JSON.stringify({ name: 'portfolio-lambda', private: true, type: 'module' }, null, 2)}\n`,
      'utf8',
    );
    await writeFile(path.join(stageDir, 'run.sh'), RUN_SH_SCRIPT, {
      encoding: 'utf8',
      mode: 0o755,
    });

    createZipArchive(stageDir, outZipPath);

    // Garante bit executável Unix (0100755) em run.sh mesmo em builds feitos no Windows NTFS
    const rawZip = await readFile(outZipPath);
    const patched = patchZipEntryUnixMode(rawZip, 'run.sh', 0o100755);
    if (patched.patchedCount === 0) {
      throw new Error('[build-lambda-zip] Entrada run.sh não encontrada no arquivo ZIP gerado.');
    }
    await writeFile(outZipPath, patched.buffer);

    const zipStat = await stat(outZipPath);
    assertZipWithinBudget(zipStat.size);

    const mb = (zipStat.size / (1024 * 1024)).toFixed(2);
    console.log(
      `[build-lambda-zip] Pacote Lambda gerado em ${outZipPath} (${mb} MB / limite 50.00 MB).`,
    );
  } finally {
    await rm(stageDir, { recursive: true, force: true });
  }
}

const isMainModule =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
