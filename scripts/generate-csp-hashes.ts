import { readdir, readFile, writeFile } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  computeCspSha256Hash,
  cspHashesManifestSchema,
  type CspHashesManifest,
  type CspRouteProfile,
} from '../src/presentation/http/cspBuilder';
import { THEME_INIT_SCRIPT } from '../src/presentation/http/themeScript';

interface RouteCheck {
  readonly pathname: string;
  readonly profile: CspRouteProfile;
  readonly allowIslandRuntime: boolean;
  readonly expectShikiWithoutInlineStyle?: boolean;
}

const REPRESENTATIVE_ROUTES: readonly RouteCheck[] = [
  { pathname: '/', profile: 'publicHome', allowIslandRuntime: true },
  { pathname: '/projetos', profile: 'publicStatic', allowIslandRuntime: false },
  {
    pathname: '/projetos/stub-slug',
    profile: 'publicStatic',
    allowIslandRuntime: false,
    expectShikiWithoutInlineStyle: true,
  },
  { pathname: '/admin/login', profile: 'admin', allowIslandRuntime: true },
];

const NON_EXECUTABLE_DATA_SCRIPT_TYPES = new Set([
  'application/ld+json',
  'application/json',
]);

interface ParsedHtmlElement {
  readonly attributes: ReadonlyMap<string, string>;
  readonly body: string;
  readonly rawOpenTag: string;
}

/**
 * Tokeniza sequencialmente atributos de uma tag de abertura HTML, consumindo valores
 * entre aspas simples/duplas como texto de valor (impedindo bypass via `data-x="src=1"`).
 */
export function parseTagAttributes(attrSource: string): ReadonlyMap<string, string> {
  const attrs = new Map<string, string>();
  let i = 0;
  const len = attrSource.length;

  while (i < len) {
    while (i < len && /[\s/]/.test(attrSource[i]!)) {
      i += 1;
    }
    if (i >= len) {
      break;
    }

    const nameStart = i;
    while (i < len && !/[\s=/>]/.test(attrSource[i]!)) {
      i += 1;
    }
    const name = attrSource.slice(nameStart, i).toLowerCase();
    if (name.length === 0) {
      i += 1;
      continue;
    }

    while (i < len && /\s/.test(attrSource[i]!)) {
      i += 1;
    }

    let value = '';
    if (i < len && attrSource[i] === '=') {
      i += 1;
      while (i < len && /\s/.test(attrSource[i]!)) {
        i += 1;
      }
      if (i < len && (attrSource[i] === '"' || attrSource[i] === "'")) {
        const quote = attrSource[i]!;
        i += 1;
        const valStart = i;
        while (i < len && attrSource[i] !== quote) {
          i += 1;
        }
        value = attrSource.slice(valStart, i);
        if (i < len && attrSource[i] === quote) {
          i += 1;
        }
      } else {
        const valStart = i;
        while (i < len && !/[\s>]/.test(attrSource[i]!)) {
          i += 1;
        }
        value = attrSource.slice(valStart, i);
      }
    }

    if (!attrs.has(name)) {
      attrs.set(name, value);
    }
  }

  return attrs;
}

/**
 * Scanner sequencial de elementos raw-text (`script`, `style`) ou `pre` respeitando
 * aspas na tag de abertura (impedindo truncamento em `data-x="a>b"`) e espaços em `</tag >`.
 */
function scanHtmlElements(html: string, tagName: 'script' | 'style' | 'pre'): ParsedHtmlElement[] {
  const results: ParsedHtmlElement[] = [];
  const lowerHtml = html.toLowerCase();
  const openPrefix = `<${tagName}`;
  const closeRegex = new RegExp(`</${tagName}\\s*>`, 'gi');
  let cursor = 0;

  while (cursor < html.length) {
    const startIdx = lowerHtml.indexOf(openPrefix, cursor);
    if (startIdx === -1) {
      break;
    }

    const afterNameIdx = startIdx + openPrefix.length;
    const boundaryChar = html[afterNameIdx];
    if (boundaryChar !== undefined && !/[\s/>]/.test(boundaryChar)) {
      cursor = afterNameIdx;
      continue;
    }

    // Avança até o `>` real da tag de abertura ignorando `>` dentro de aspas
    let openEnd = afterNameIdx;
    let activeQuote: '"' | "'" | null = null;
    while (openEnd < html.length) {
      const ch = html[openEnd]!;
      if (activeQuote !== null) {
        if (ch === activeQuote) {
          activeQuote = null;
        }
      } else if (ch === '"' || ch === "'") {
        activeQuote = ch;
      } else if (ch === '>') {
        break;
      }
      openEnd += 1;
    }

    if (openEnd >= html.length) {
      break;
    }

    const attrSource = html.slice(afterNameIdx, openEnd);
    const rawOpenTag = html.slice(startIdx, openEnd + 1);
    const attributes = parseTagAttributes(attrSource);

    closeRegex.lastIndex = openEnd + 1;
    const closeMatch = closeRegex.exec(html);
    if (closeMatch === null) {
      cursor = openEnd + 1;
      continue;
    }

    const body = html.slice(openEnd + 1, closeMatch.index);
    results.push({ attributes, body, rawOpenTag });
    cursor = closeMatch.index + closeMatch[0].length;
  }

  return results;
}

/**
 * Abordagem fail-closed: ignora EXCLUSIVAMENTE blocos de dados JSON/JSON-LD.
 * Qualquer outro tipo (vazio, module, text/javascript com charset, importmap, speculationrules, etc.)
 * é tratado como governado por CSP e precisa passar na allowlist.
 */
function isExecutableScriptType(typeAttr: string | undefined): boolean {
  if (typeAttr === undefined) {
    return true;
  }
  const mediaType = (typeAttr.split(';')[0] ?? '').trim().toLowerCase();
  if (mediaType === '') {
    return true;
  }
  return !NON_EXECUTABLE_DATA_SCRIPT_TYPES.has(mediaType);
}

function isAllowedInlineScript(content: string, allowIslandRuntime: boolean): boolean {
  if (content === THEME_INIT_SCRIPT) {
    return true;
  }
  if (!allowIslandRuntime) {
    return false;
  }
  const isAstroIslandBootstrap =
    content.includes('astro-island') &&
    (content.includes('customElements') || content.includes('AstroIsland'));
  const isAstroDirectiveSnippet =
    content.includes('self.Astro') &&
    (content.includes('.visible') || content.includes('.load'));

  return isAstroIslandBootstrap || isAstroDirectiveSnippet;
}

function isAllowedInlineStyle(content: string, allowIslandRuntime: boolean): boolean {
  if (!allowIslandRuntime) {
    return false;
  }
  return content.trim() === 'astro-island,astro-slot,astro-static-slot{display:contents}';
}

export interface ExtractedInlineBlocks {
  readonly scriptHashes: readonly string[];
  readonly styleHashes: readonly string[];
}

export function extractAndValidateInlineBlocks(
  html: string,
  route: RouteCheck,
): ExtractedInlineBlocks {
  const scriptHashes = new Set<string>();
  const styleHashes = new Set<string>();

  for (const scriptEl of scanHtmlElements(html, 'script')) {
    if (scriptEl.attributes.has('src')) {
      continue;
    }

    const typeAttr = scriptEl.attributes.get('type');
    if (!isExecutableScriptType(typeAttr)) {
      continue;
    }

    if (scriptEl.body.length === 0) {
      continue;
    }

    if (!isAllowedInlineScript(scriptEl.body, route.allowIslandRuntime)) {
      throw new Error(
        `[generate-csp-hashes] Script inline não autorizado detectado em ${route.pathname}: "${scriptEl.body.slice(0, 120)}"`,
      );
    }

    scriptHashes.add(computeCspSha256Hash(scriptEl.body));
  }

  for (const styleEl of scanHtmlElements(html, 'style')) {
    if (styleEl.body.length === 0) {
      continue;
    }

    if (!isAllowedInlineStyle(styleEl.body, route.allowIslandRuntime)) {
      throw new Error(
        `[generate-csp-hashes] Bloco <style> inline não autorizado detectado em ${route.pathname}: "${styleEl.body.slice(0, 120)}"`,
      );
    }

    styleHashes.add(computeCspSha256Hash(styleEl.body));
  }

  if (route.expectShikiWithoutInlineStyle) {
    const shikiBlocks = scanHtmlElements(html, 'pre').filter((el) => {
      const cls = el.attributes.get('class') ?? '';
      return cls.split(/\s+/).includes('shiki');
    });

    if (shikiBlocks.length === 0) {
      throw new Error(
        `[generate-csp-hashes] Rota ${route.pathname} deveria renderizar bloco <pre class="shiki"> no modo stub.`,
      );
    }

    for (const block of shikiBlocks) {
      if (block.attributes.has('style') || /\bstyle\s*=/i.test(block.body)) {
        throw new Error(
          `[generate-csp-hashes] Atributo style="" detectado dentro de <pre class="shiki"> em ${route.pathname}.`,
        );
      }
    }
  }

  return {
    scriptHashes: [...scriptHashes].sort(),
    styleHashes: [...styleHashes].sort(),
  };
}

/**
 * Garante que nenhum CSS compilado em dist/client/_astro/ contenha data:font/
 * (bloqueado por font-src 'self') ou fontes externas do Google Fonts.
 */
async function verifyCompiledStylesheets(): Promise<void> {
  const astroAssetsDir = path.resolve(process.cwd(), 'dist', 'client', '_astro');
  const files = await readdir(astroAssetsDir);
  const cssFiles = files.filter((file) => file.endsWith('.css'));

  if (cssFiles.length === 0) {
    throw new Error('[generate-csp-hashes] Nenhum arquivo CSS encontrado em dist/client/_astro/.');
  }

  for (const cssFile of cssFiles) {
    const content = await readFile(path.join(astroAssetsDir, cssFile), 'utf8');
    if (/data:font\//i.test(content)) {
      throw new Error(
        `[generate-csp-hashes] Fonte inlinada via data:font/ detectada em ${cssFile} (viola font-src 'self').`,
      );
    }
    if (/fonts\.(?:googleapis|gstatic)\.com/i.test(content)) {
      throw new Error(
        `[generate-csp-hashes] Referência externa ao Google Fonts detectada em ${cssFile}.`,
      );
    }
  }
}

async function fetchRouteHtml(baseUrl: string, pathname: string): Promise<string> {
  const response = await fetch(`${baseUrl}${pathname}`, {
    headers: { Accept: 'text/html' },
  });
  if (response.status !== 200) {
    throw new Error(
      `[generate-csp-hashes] Falha ao renderizar ${pathname}: HTTP ${response.status}`,
    );
  }
  return response.text();
}

async function main(): Promise<void> {
  // Segurança fail-closed: jamais permitir modo de extração em production
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      '[generate-csp-hashes] Execução explicitamente proibida quando NODE_ENV=production.',
    );
  }

  process.env.NODE_ENV = 'test';
  process.env.CSP_HASH_EXTRACTION_MODE = '1';

  await verifyCompiledStylesheets();

  const entryPath = path.resolve(process.cwd(), 'dist', 'server', 'entry.mjs');
  const entryMod = (await import(pathToFileURL(entryPath).href)) as {
    handler: (
      req: http.IncomingMessage,
      res: http.ServerResponse,
      next?: () => void,
    ) => void;
  };

  const server = http.createServer((req, res) => {
    entryMod.handler(req, res);
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });

  try {
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const acc: Record<CspRouteProfile, { scriptHashes: Set<string>; styleHashes: Set<string> }> = {
      publicHome: { scriptHashes: new Set(), styleHashes: new Set() },
      publicStatic: { scriptHashes: new Set(), styleHashes: new Set() },
      admin: { scriptHashes: new Set(), styleHashes: new Set() },
    };

    for (const route of REPRESENTATIVE_ROUTES) {
      const html = await fetchRouteHtml(baseUrl, route.pathname);
      const extracted = extractAndValidateInlineBlocks(html, route);
      for (const h of extracted.scriptHashes) {
        acc[route.profile].scriptHashes.add(h);
      }
      for (const h of extracted.styleHashes) {
        acc[route.profile].styleHashes.add(h);
      }
    }

    const manifest: CspHashesManifest = cspHashesManifestSchema.parse({
      publicHome: {
        scriptHashes: [...acc.publicHome.scriptHashes].sort(),
        styleHashes: [...acc.publicHome.styleHashes].sort(),
      },
      publicStatic: {
        scriptHashes: [...acc.publicStatic.scriptHashes].sort(),
        styleHashes: [...acc.publicStatic.styleHashes].sort(),
      },
      admin: {
        scriptHashes: [...acc.admin.scriptHashes].sort(),
        styleHashes: [...acc.admin.styleHashes].sort(),
      },
    });

    if (manifest.publicStatic.styleHashes.length > 0) {
      throw new Error(
        '[generate-csp-hashes] publicStatic não pode conter styleHashes inline.',
      );
    }

    const outputPath = path.resolve(process.cwd(), 'dist', 'server', 'csp-hashes.json');
    await writeFile(outputPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

    console.log(
      `[generate-csp-hashes] Manifesto CSP gravado em ${outputPath} ` +
        `(publicHome: ${manifest.publicHome.scriptHashes.length}s/${manifest.publicHome.styleHashes.length}c, ` +
        `publicStatic: ${manifest.publicStatic.scriptHashes.length}s/${manifest.publicStatic.styleHashes.length}c, ` +
        `admin: ${manifest.admin.scriptHashes.length}s/${manifest.admin.styleHashes.length}c).`,
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const isMainModule =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
