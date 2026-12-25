import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { THEME_INIT_SCRIPT } from '@/presentation/http/themeScript';

export type CspRouteProfile = 'publicHome' | 'publicStatic' | 'admin';

const sha256HashSchema = z
  .string()
  .regex(/^'sha256-[A-Za-z0-9+/]{43}='$/, 'Hash CSP SHA-256 inválido');

const profileHashesSchema = z.object({
  scriptHashes: z.array(sha256HashSchema),
  styleHashes: z.array(sha256HashSchema),
});

export const cspHashesManifestSchema = z.object({
  publicHome: profileHashesSchema,
  publicStatic: profileHashesSchema,
  admin: profileHashesSchema,
});

export type CspProfileHashes = z.infer<typeof profileHashesSchema>;
export type CspHashesManifest = z.infer<typeof cspHashesManifestSchema>;

export function computeCspSha256Hash(content: string): string {
  const digest = createHash('sha256').update(content, 'utf8').digest('base64');
  return `'sha256-${digest}'`;
}

export function resolveCspProfile(pathname: string): CspRouteProfile {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return 'admin';
  }
  if (pathname === '/') {
    return 'publicHome';
  }
  return 'publicStatic';
}

export interface BuildCspHeaderInput {
  readonly profile: CspRouteProfile;
  readonly hashes: CspProfileHashes;
  readonly mediaPublicUrl: string;
  readonly r2AccountId: string;
}

export function buildCspHeader(input: BuildCspHeaderInput): string {
  const mediaOrigin = new URL(input.mediaPublicUrl).origin;
  const r2Origin = `https://${input.r2AccountId}.r2.cloudflarestorage.com`;
  const scriptTokens = input.hashes.scriptHashes.join(' ');
  const styleTokens = input.hashes.styleHashes.join(' ');

  const scriptSrcBase = scriptTokens.length > 0 ? `'self' ${scriptTokens}` : `'self'`;
  const styleSrcBase = styleTokens.length > 0 ? `'self' ${styleTokens}` : `'self'`;

  if (input.profile === 'publicHome') {
    return [
      `default-src 'self'`,
      `script-src ${scriptSrcBase} https://challenges.cloudflare.com`,
      `style-src ${styleSrcBase}`,
      `style-src-elem ${styleSrcBase}`,
      `style-src-attr 'unsafe-inline'`,
      `font-src 'self'`,
      `img-src 'self' ${mediaOrigin}`,
      `connect-src 'self' https://challenges.cloudflare.com`,
      `frame-src https://challenges.cloudflare.com`,
      `frame-ancestors 'none'`,
      `base-uri 'self'`,
      `form-action 'self'`,
      `object-src 'none'`,
    ].join('; ');
  }

  if (input.profile === 'admin') {
    return [
      `default-src 'self'`,
      `script-src ${scriptSrcBase}`,
      `style-src ${styleSrcBase}`,
      `style-src-elem ${styleSrcBase}`,
      `style-src-attr 'none'`,
      `font-src 'self'`,
      `img-src 'self' ${mediaOrigin} ${r2Origin} blob:`,
      `connect-src 'self' ${r2Origin}`,
      `frame-src 'none'`,
      `frame-ancestors 'none'`,
      `base-uri 'self'`,
      `form-action 'self'`,
      `object-src 'none'`,
    ].join('; ');
  }

  // publicStatic (/projetos, /projetos/:slug, 404): zero ilhas React e zero <style> inline
  return [
    `default-src 'self'`,
    `script-src ${scriptSrcBase}`,
    `style-src 'self'`,
    `style-src-elem 'self'`,
    `style-src-attr 'none'`,
    `font-src 'self'`,
    `img-src 'self' ${mediaOrigin}`,
    `connect-src 'self'`,
    `frame-src 'none'`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `object-src 'none'`,
  ].join('; ');
}

export interface LoadCspHashesOptions {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly isExtractionMode: boolean;
  readonly manifestPath?: string;
}

/**
 * Resolve o caminho do manifesto csp-hashes.json relativamente ao módulo compilado
 * (dist/server/entry.mjs, dist/server/chunks/*.mjs ou /var/task/server/* na Lambda),
 * com fallback para process.cwd()/dist/server/csp-hashes.json.
 */
export function resolveDefaultCspManifestPath(): string {
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(moduleDir, 'csp-hashes.json'),
    path.resolve(moduleDir, '..', 'csp-hashes.json'),
    path.resolve(process.cwd(), 'dist', 'server', 'csp-hashes.json'),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  return candidates[0]!;
}

let cachedManifest: CspHashesManifest | null = null;

function createDevFallbackManifest(): CspHashesManifest {
  const themeHash = computeCspSha256Hash(THEME_INIT_SCRIPT);
  return {
    publicHome: { scriptHashes: [themeHash], styleHashes: [] },
    publicStatic: { scriptHashes: [themeHash], styleHashes: [] },
    admin: { scriptHashes: [themeHash], styleHashes: [] },
  };
}

/**
 * Carrega e valida csp-hashes.json em RAM.
 * Em `production`, falha fechado (fail-closed) se o arquivo estiver ausente, corrompido
 * ou sem hashes mínimos obrigatórios.
 */
export function loadCspHashesManifest(
  options: LoadCspHashesOptions,
): CspHashesManifest | null {
  if (options.isExtractionMode && options.nodeEnv !== 'production') {
    return null;
  }

  if (cachedManifest !== null && options.manifestPath === undefined) {
    return cachedManifest;
  }

  const targetPath = options.manifestPath ?? resolveDefaultCspManifestPath();

  let raw: string;
  try {
    raw = readFileSync(targetPath, 'utf8');
  } catch (error: unknown) {
    if (options.nodeEnv === 'production') {
      throw new Error(
        `Manifesto CSP obrigatório ausente em production (${targetPath}). Execute o build completo.`,
        { cause: error },
      );
    }
    return createDevFallbackManifest();
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch (error: unknown) {
    throw new Error(`Manifesto CSP corrompido (JSON inválido) em ${targetPath}.`, {
      cause: error,
    });
  }

  const parsed = cspHashesManifestSchema.safeParse(decoded);
  if (!parsed.success) {
    throw new Error(
      `Manifesto CSP inválido em ${targetPath}: ${parsed.error.issues.map((i) => i.message).join('; ')}`,
    );
  }

  const manifest = parsed.data;
  if (
    manifest.publicHome.scriptHashes.length === 0 ||
    manifest.publicStatic.scriptHashes.length === 0 ||
    manifest.admin.scriptHashes.length === 0 ||
    manifest.publicStatic.styleHashes.length > 0
  ) {
    throw new Error(
      `Manifesto CSP inconsistente em ${targetPath}: hashes obrigatórios ausentes ou styleHashes presentes em publicStatic.`,
    );
  }

  if (options.manifestPath === undefined) {
    cachedManifest = manifest;
  }

  return manifest;
}

export function resetCspHashesCacheForTests(): void {
  cachedManifest = null;
}
