import { createHighlighterCore, type HighlighterCore } from '@shikijs/core';
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript';
import langBash from '@shikijs/langs/bash';
import langCss from '@shikijs/langs/css';
import langHtml from '@shikijs/langs/html';
import langJavascript from '@shikijs/langs/javascript';
import langJson from '@shikijs/langs/json';
import langPython from '@shikijs/langs/python';
import langSql from '@shikijs/langs/sql';
import langTsx from '@shikijs/langs/tsx';
import langTypescript from '@shikijs/langs/typescript';
import langYaml from '@shikijs/langs/yaml';
import { Marked, type Tokens } from 'marked';
import sanitizeHtml from 'sanitize-html';
import type { Project, RenderedCaseStudyHtml } from '@/domain/project/projectTypes';

const TOKEN_SENTINEL_COLORS = {
  kw: '#000001',
  str: '#000002',
  num: '#000003',
  cmt: '#000004',
  fn: '#000005',
  fg: '#000006',
} as const;

const COLOR_TO_CLASS: Readonly<Record<string, string>> = {
  [TOKEN_SENTINEL_COLORS.kw]: 'tok-kw',
  [TOKEN_SENTINEL_COLORS.str]: 'tok-str',
  [TOKEN_SENTINEL_COLORS.num]: 'tok-num',
  [TOKEN_SENTINEL_COLORS.cmt]: 'tok-cmt',
  [TOKEN_SENTINEL_COLORS.fn]: 'tok-fn',
};

const SHIKI_CLASS_THEME = {
  name: 'portfolio-class-map',
  type: 'dark' as const,
  fg: TOKEN_SENTINEL_COLORS.fg,
  bg: '#000000',
  tokenColors: [
    {
      scope: ['comment', 'punctuation.definition.comment'],
      settings: { foreground: TOKEN_SENTINEL_COLORS.cmt },
    },
    {
      scope: ['string', 'string.quoted', 'string.template', 'punctuation.definition.string'],
      settings: { foreground: TOKEN_SENTINEL_COLORS.str },
    },
    {
      scope: ['constant.numeric', 'constant.language', 'constant.character'],
      settings: { foreground: TOKEN_SENTINEL_COLORS.num },
    },
    {
      scope: [
        'keyword',
        'storage.type',
        'storage.modifier',
        'keyword.operator',
        'keyword.control',
        'entity.name.tag',
      ],
      settings: { foreground: TOKEN_SENTINEL_COLORS.kw },
    },
    {
      scope: [
        'entity.name.function',
        'support.function',
        'entity.name.type',
        'entity.name.class',
        'support.type',
        'entity.other.attribute-name',
      ],
      settings: { foreground: TOKEN_SENTINEL_COLORS.fn },
    },
  ],
};

const LANGUAGE_ALIASES: Readonly<Record<string, string>> = {
  ts: 'typescript',
  typescript: 'typescript',
  tsx: 'tsx',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  javascript: 'javascript',
  py: 'python',
  python: 'python',
  sql: 'sql',
  sh: 'bash',
  shell: 'bash',
  bash: 'bash',
  zsh: 'bash',
  json: 'json',
  yml: 'yaml',
  yaml: 'yaml',
  html: 'html',
  css: 'css',
};

let highlighterPromise: Promise<HighlighterCore> | null = null;

function getHighlighter(): Promise<HighlighterCore> {
  if (highlighterPromise === null) {
    highlighterPromise = createHighlighterCore({
      themes: [SHIKI_CLASS_THEME],
      langs: [
        langTypescript,
        langTsx,
        langJavascript,
        langPython,
        langSql,
        langBash,
        langJson,
        langYaml,
        langHtml,
        langCss,
      ],
      engine: createJavaScriptRegexEngine(),
    }).catch((err: unknown) => {
      highlighterPromise = null;
      throw err;
    });
  }
  return highlighterPromise;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeLanguage(rawLang: string | undefined): string | null {
  if (rawLang === undefined) {
    return null;
  }
  const firstToken = rawLang.trim().toLowerCase().split(/\s+/)[0] ?? '';
  return LANGUAGE_ALIASES[firstToken] ?? null;
}

async function highlightCodeToClasses(code: string, rawLang?: string): Promise<string> {
  const normalizedLang = normalizeLanguage(rawLang);
  if (normalizedLang === null) {
    return `<pre class="shiki" tabindex="0"><code>${escapeHtml(code)}</code></pre>`;
  }

  const highlighter = await getHighlighter();
  const result = highlighter.codeToTokens(code, {
    lang: normalizedLang,
    theme: SHIKI_CLASS_THEME.name,
  });

  const renderedLines = result.tokens.map((line) =>
    line
      .map((token) => {
        const escaped = escapeHtml(token.content);
        const cssClass =
          token.color !== undefined
            ? COLOR_TO_CLASS[token.color.toLowerCase()]
            : undefined;
        if (cssClass === undefined) {
          return escaped;
        }
        return `<span class="${cssClass}">${escaped}</span>`;
      })
      .join(''),
  );

  return `<pre class="shiki" tabindex="0"><code class="language-${normalizedLang}">${renderedLines.join('\n')}</code></pre>`;
}

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p',
    'br',
    'strong',
    'em',
    'del',
    'code',
    'pre',
    'span',
    'ul',
    'ol',
    'li',
    'blockquote',
    'h3',
    'h4',
    'a',
    'hr',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    pre: ['class', 'tabindex'],
    code: ['class'],
    span: ['class'],
  },
  allowedClasses: {
    pre: ['shiki'],
    code: [/^language-[a-z0-9-]+$/],
    span: ['tok-kw', 'tok-str', 'tok-num', 'tok-cmt', 'tok-fn'],
  },
  allowedSchemes: ['https', 'http', 'mailto'],
  allowedSchemesAppliedToAttributes: ['href'],
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  transformTags: {
    // Rebaixa h1/h2 para h3 e h5/h6 para h4 preservando hierarquia WCAG de headings
    h1: 'h3',
    h2: 'h3',
    h5: 'h4',
    h6: 'h4',
    pre: (_tagName, attribs) => {
      const isShiki = (attribs.class ?? '').split(/\s+/).includes('shiki');
      return {
        tagName: 'pre',
        attribs: isShiki ? { class: 'shiki', tabindex: '0' } : {},
      };
    },
    a: (_tagName, attribs) => {
      // Remove controles ASCII C0/DEL (incl. \t, \r, \n, \x00-\x1f) para impedir bypass WHATWG URL
      // eslint-disable-next-line no-control-regex
      const cleanedHref = (attribs.href ?? '').replace(/[\u0000-\u001f\u007f]+/g, '').trim();
      const safeAttribs: Record<string, string> = {};

      if (attribs.title !== undefined && attribs.title.trim().length > 0) {
        safeAttribs.title = attribs.title.trim();
      }

      if (cleanedHref.length > 0) {
        if (
          cleanedHref.startsWith('#') ||
          (cleanedHref.startsWith('/') &&
            !cleanedHref.startsWith('//') &&
            !cleanedHref.startsWith('/\\'))
        ) {
          safeAttribs.href = cleanedHref;
        } else if (/^mailto:[^\s<>]+$/i.test(cleanedHref)) {
          safeAttribs.href = cleanedHref;
        } else if (/^https?:\/\//i.test(cleanedHref)) {
          try {
            const parsed = new URL(cleanedHref);
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
              safeAttribs.href = parsed.href;
              safeAttribs.target = '_blank';
              safeAttribs.rel = 'noopener noreferrer';
            }
          } catch {
            // URL malformada descartada
          }
        }
      }

      return {
        tagName: 'a',
        attribs: safeAttribs,
      };
    },
  },
};

/**
 * Converte Markdown de estudo de caso para HTML seguro:
 * 1. Realça blocos de código via `@shikijs/core` + engine JS pura (zero WASM, zero `style=""`);
 * 2. Sanitiza o HTML resultante por allowlist estrita contra XSS (`<script>`, `<iframe>`, `on*`,
 *    `javascript:`, `data:`, `style=""`) e força `rel="noopener noreferrer"` em links externos.
 */
export async function renderSafeCaseStudyMarkdown(markdown: string): Promise<string> {
  if (markdown.trim().length === 0) {
    return '';
  }

  const marked = new Marked({ gfm: true, breaks: false });
  const tokens = marked.lexer(markdown);
  const highlightedBlocks = new Map<Tokens.Code, string>();

  const codeTasks: Promise<void>[] = [];
  marked.walkTokens(tokens, (token) => {
    if (token.type === 'code') {
      const codeToken = token as Tokens.Code;
      codeTasks.push(
        highlightCodeToClasses(codeToken.text, codeToken.lang).then((html) => {
          highlightedBlocks.set(codeToken, html);
        }),
      );
    }
  });
  await Promise.all(codeTasks);

  marked.use({
    renderer: {
      code(token: Tokens.Code): string {
        return (
          highlightedBlocks.get(token) ??
          `<pre class="shiki"><code>${escapeHtml(token.text)}</code></pre>`
        );
      },
    },
  });

  const rawHtml = marked.parser(tokens);
  return sanitizeHtml(rawHtml, SANITIZE_OPTIONS).trim();
}

export async function renderCaseStudySections(
  project: Pick<Project, 'contextProblem' | 'solution' | 'resultsMetrics'>,
): Promise<RenderedCaseStudyHtml> {
  const [contextProblemHtml, solutionHtml, resultsMetricsHtml] = await Promise.all([
    renderSafeCaseStudyMarkdown(project.contextProblem),
    renderSafeCaseStudyMarkdown(project.solution),
    renderSafeCaseStudyMarkdown(project.resultsMetrics),
  ]);

  return {
    contextProblemHtml,
    solutionHtml,
    resultsMetricsHtml,
  };
}
