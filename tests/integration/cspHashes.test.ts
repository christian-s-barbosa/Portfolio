import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  isCspHashExtractionMode,
  isE2eInMemoryMode,
} from '@/infrastructure/container';
import {
  computeCspSha256Hash,
  cspHashesManifestSchema,
} from '@/presentation/http/cspBuilder';
import { THEME_INIT_SCRIPT } from '@/presentation/http/themeScript';
import { extractAndValidateInlineBlocks } from '../../scripts/generate-csp-hashes';

describe('generate-csp-hashes.ts e modo de extração', () => {
  it('restringe isCspHashExtractionMode e isE2eInMemoryMode exclusivamente a NODE_ENV=test e recusa production', () => {
    expect(
      isCspHashExtractionMode({ NODE_ENV: 'test', CSP_HASH_EXTRACTION_MODE: '1' }),
    ).toBe(true);
    expect(
      isCspHashExtractionMode({ NODE_ENV: 'production', CSP_HASH_EXTRACTION_MODE: '1' }),
    ).toBe(false);
    expect(
      isCspHashExtractionMode({ NODE_ENV: 'development', CSP_HASH_EXTRACTION_MODE: '1' }),
    ).toBe(false);
    expect(
      isCspHashExtractionMode({ NODE_ENV: 'test', CSP_HASH_EXTRACTION_MODE: '0' }),
    ).toBe(false);

    expect(isE2eInMemoryMode({ NODE_ENV: 'test', E2E_IN_MEMORY_MODE: '1' })).toBe(true);
    expect(isE2eInMemoryMode({ NODE_ENV: 'production', E2E_IN_MEMORY_MODE: '1' })).toBe(false);
    expect(isE2eInMemoryMode({ NODE_ENV: 'development', E2E_IN_MEMORY_MODE: '1' })).toBe(false);
  });

  it('ignora script application/ld+json e extrai apenas THEME_INIT_SCRIPT em rota estática', () => {
    const html = `<!doctype html><html><head>
      <script>${THEME_INIT_SCRIPT}</script>
      <script type="application/ld+json">{"@type":"CreativeWork"}</script>
    </head><body>
      <pre class="shiki"><code><span class="tok-kw">const</span> x = 1;</code></pre>
    </body></html>`;

    const extracted = extractAndValidateInlineBlocks(html, {
      pathname: '/projetos/stub-slug',
      profile: 'publicStatic',
      allowIslandRuntime: false,
      expectShikiWithoutInlineStyle: true,
    });

    expect(extracted.scriptHashes).toEqual([computeCspSha256Hash(THEME_INIT_SCRIPT)]);
    expect(extracted.styleHashes).toEqual([]);
  });

  it('bloqueia bypass via data-src, data-type, valores citados, aspas com >, </script >, importmap e MIME com charset', () => {
    const bypassCases = [
      `<html><head><script data-src="https://ok.example/a.js">alert(1)</script></head></html>`,
      `<html><head><script data-type="application/ld+json">alert(1)</script></head></html>`,
      `<html><head><script data-x="foo src=1">alert(1)</script></head></html>`,
      `<html><head><script data-x="foo type=application/ld+json bar">alert(1)</script></head></html>`,
      `<html><head><script data-x="a>b">alert(1)</script></head></html>`,
      `<html><head><script>alert(1)</script ></head></html>`,
      `<html><head><script type="importmap">{"imports":{}}</script></head></html>`,
      `<html><head><script type="text/javascript; charset=utf-8">alert(1)</script></head></html>`,
    ];

    for (const html of bypassCases) {
      expect(() =>
        extractAndValidateInlineBlocks(html, {
          pathname: '/projetos',
          profile: 'publicStatic',
          allowIslandRuntime: false,
        }),
      ).toThrow(/Script inline não autorizado/i);
    }
  });

  it('falha o build se surgir <style> inline em rota sem ilhas ou style="" em qualquer <pre class="shiki">', () => {
    const htmlWithInlineStyle = `<html><head><script>${THEME_INIT_SCRIPT}</script><style>body{color:red}</style></head></html>`;
    expect(() =>
      extractAndValidateInlineBlocks(htmlWithInlineStyle, {
        pathname: '/projetos',
        profile: 'publicStatic',
        allowIslandRuntime: false,
      }),
    ).toThrow(/Bloco <style> inline não autorizado/i);

    const htmlWithSecondShikiStyle = `<html><head><script>${THEME_INIT_SCRIPT}</script></head><body>
      <pre class="shiki"><code><span class="tok-kw">const</span> a = 1;</code></pre>
      <pre class="shiki"><code><span style="color:#fff">x</span></code></pre>
    </body></html>`;
    expect(() =>
      extractAndValidateInlineBlocks(htmlWithSecondShikiStyle, {
        pathname: '/projetos/stub-slug',
        profile: 'publicStatic',
        allowIslandRuntime: false,
        expectShikiWithoutInlineStyle: true,
      }),
    ).toThrow(/style="" detectado dentro de <pre class="shiki">/i);
  });

  it('valida artefatos reais de build (dist/server/csp-hashes.json e CSS sem data:font/) quando dist/ existe', () => {
    const manifestPath = path.resolve(process.cwd(), 'dist', 'server', 'csp-hashes.json');
    const astroDir = path.resolve(process.cwd(), 'dist', 'client', '_astro');
    if (!existsSync(manifestPath) || !existsSync(astroDir)) {
      if (process.env.CI) {
        throw new Error('Artefatos de build ausentes em CI; execute npm run build antes dos testes.');
      }
      return;
    }

    const manifest = cspHashesManifestSchema.parse(
      JSON.parse(readFileSync(manifestPath, 'utf8')),
    );
    const themeHash = computeCspSha256Hash(THEME_INIT_SCRIPT);

    expect(manifest.publicHome.scriptHashes).toContain(themeHash);
    expect(manifest.publicStatic.scriptHashes).toEqual([themeHash]);
    expect(manifest.publicStatic.styleHashes).toEqual([]);
    expect(manifest.admin.scriptHashes).toContain(themeHash);

    const cssFiles = readdirSync(astroDir).filter((file) => file.endsWith('.css'));
    expect(cssFiles.length).toBeGreaterThan(0);
    for (const cssFile of cssFiles) {
      const css = readFileSync(path.join(astroDir, cssFile), 'utf8');
      expect(css).not.toMatch(/data:font\//i);
      expect(css).not.toContain('--color-bg:var(--color-bg)');
      expect(css).not.toContain('google-font-licenses');
    }
  });
});
