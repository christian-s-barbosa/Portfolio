import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildCspHeader,
  computeCspSha256Hash,
  loadCspHashesManifest,
  resetCspHashesCacheForTests,
  resolveCspProfile,
} from '@/presentation/http/cspBuilder';
import { THEME_INIT_SCRIPT } from '@/presentation/http/themeScript';

describe('cspBuilder.ts', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    resetCspHashesCacheForTests();
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('resolve corretamente os 3 perfis de rota CSP', () => {
    expect(resolveCspProfile('/')).toBe('publicHome');
    expect(resolveCspProfile('/projetos')).toBe('publicStatic');
    expect(resolveCspProfile('/projetos/meu-projeto')).toBe('publicStatic');
    expect(resolveCspProfile('/admin')).toBe('admin');
    expect(resolveCspProfile('/admin/login')).toBe('admin');
  });

  it('monta diretivas exatas por perfil (Turnstile apenas em /, R2/blob apenas em /admin, style-src-attr none fora de /)', () => {
    const themeHash = computeCspSha256Hash(THEME_INIT_SCRIPT);
    const islandStyleHash = computeCspSha256Hash(
      'astro-island,astro-slot,astro-static-slot{display:contents}',
    );

    const homeCsp = buildCspHeader({
      profile: 'publicHome',
      hashes: { scriptHashes: [themeHash], styleHashes: [islandStyleHash] },
      mediaPublicUrl: 'https://media.example.com',
      r2AccountId: 'acc1234567890',
    });
    expect(homeCsp).toContain(`script-src 'self' ${themeHash} https://challenges.cloudflare.com`);
    expect(homeCsp).toContain(`style-src-elem 'self' ${islandStyleHash}`);
    expect(homeCsp).toContain(`style-src-attr 'unsafe-inline'`);
    expect(homeCsp).toContain(`frame-src https://challenges.cloudflare.com`);
    expect(homeCsp).not.toContain('r2.cloudflarestorage.com');

    const staticCsp = buildCspHeader({
      profile: 'publicStatic',
      hashes: { scriptHashes: [themeHash], styleHashes: [] },
      mediaPublicUrl: 'https://media.example.com',
      r2AccountId: 'acc1234567890',
    });
    expect(staticCsp).toContain(`script-src 'self' ${themeHash}`);
    expect(staticCsp).toContain(`style-src-elem 'self'`);
    expect(staticCsp).toContain(`style-src-attr 'none'`);
    expect(staticCsp).toContain(`frame-src 'none'`);
    expect(staticCsp).not.toContain('challenges.cloudflare.com');

    const adminCsp = buildCspHeader({
      profile: 'admin',
      hashes: { scriptHashes: [themeHash], styleHashes: [islandStyleHash] },
      mediaPublicUrl: 'https://media.example.com',
      r2AccountId: 'acc1234567890',
    });
    expect(adminCsp).toContain(`style-src-attr 'none'`);
    expect(adminCsp).toContain(
      `img-src 'self' https://media.example.com https://acc1234567890.r2.cloudflarestorage.com blob:`,
    );
    expect(adminCsp).toContain(`connect-src 'self' https://acc1234567890.r2.cloudflarestorage.com`);
    expect(adminCsp).not.toContain('challenges.cloudflare.com');
  });

  it('falha fechado (fail-closed) em production quando manifesto está ausente, corrompido ou inconsistente', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'csp-test-'));
    tempDirs.push(dir);
    const missingFile = path.join(dir, 'missing.json');

    expect(() =>
      loadCspHashesManifest({
        nodeEnv: 'production',
        isExtractionMode: false,
        manifestPath: missingFile,
      }),
    ).toThrow(/Manifesto CSP obrigatório ausente/i);

    // Mesmo se isExtractionMode=true for passado acidentalmente em production, continua fail-closed
    expect(() =>
      loadCspHashesManifest({
        nodeEnv: 'production',
        isExtractionMode: true,
        manifestPath: missingFile,
      }),
    ).toThrow(/Manifesto CSP obrigatório ausente/i);

    const invalidStyleStaticFile = path.join(dir, 'bad-static.json');
    const h = computeCspSha256Hash(THEME_INIT_SCRIPT);
    writeFileSync(
      invalidStyleStaticFile,
      JSON.stringify({
        publicHome: { scriptHashes: [h], styleHashes: [] },
        publicStatic: { scriptHashes: [h], styleHashes: [h] },
        admin: { scriptHashes: [h], styleHashes: [] },
      }),
      'utf8',
    );

    expect(() =>
      loadCspHashesManifest({
        nodeEnv: 'production',
        isExtractionMode: false,
        manifestPath: invalidStyleStaticFile,
      }),
    ).toThrow(/inconsistente/i);

    const corruptedFile = path.join(dir, 'corrupted.json');
    writeFileSync(corruptedFile, '{not-valid-json', 'utf8');
    expect(() =>
      loadCspHashesManifest({
        nodeEnv: 'production',
        isExtractionMode: false,
        manifestPath: corruptedFile,
      }),
    ).toThrow(/corrompido/i);

    const badHashFile = path.join(dir, 'bad-hash.json');
    writeFileSync(
      badHashFile,
      JSON.stringify({
        publicHome: { scriptHashes: ["'sha256-curto='"], styleHashes: [] },
        publicStatic: { scriptHashes: [h], styleHashes: [] },
        admin: { scriptHashes: [h], styleHashes: [] },
      }),
      'utf8',
    );
    expect(() =>
      loadCspHashesManifest({
        nodeEnv: 'production',
        isExtractionMode: false,
        manifestPath: badHashFile,
      }),
    ).toThrow(/Manifesto CSP inválido/i);
  });

  it('omite leitura em modo de extração durante test', () => {
    const res = loadCspHashesManifest({
      nodeEnv: 'test',
      isExtractionMode: true,
      manifestPath: '/non-existent-path/csp-hashes.json',
    });
    expect(res).toBeNull();
  });
});
