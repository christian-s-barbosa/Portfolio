import { describe, expect, it } from 'vitest';
import {
  renderCaseStudySections,
  renderSafeCaseStudyMarkdown,
} from '@/domain/content/markdown';

describe('domain/content/markdown.ts', () => {
  it('realça código via @shikijs/core JS engine emitindo classes .tok-* sem nenhum atributo style=""', async () => {
    const md = [
      'Exemplo em TypeScript:',
      '',
      '```ts',
      '// comentário de exemplo',
      'export function calcular(total: number): string {',
      '  const prefixo = "ok";',
      '  return `${prefixo}:${total + 42}`;',
      '}',
      '```',
      '',
      '```python',
      'def processar(x):',
      '    return "feito" if x > 10 else "erro"',
      '```',
    ].join('\n');

    const html = await renderSafeCaseStudyMarkdown(md);

    expect(html).toContain('<pre class="shiki" tabindex="0"><code class="language-typescript">');
    expect(html).toContain('<pre class="shiki" tabindex="0"><code class="language-python">');
    expect(html).toContain('class="tok-kw"');
    expect(html).toContain('class="tok-str"');
    expect(html).toContain('class="tok-num"');
    expect(html).toContain('class="tok-cmt"');
    expect(html).toContain('class="tok-fn"');
    expect(html).not.toMatch(/\bstyle\s*=/i);
  });

  it('faz fallback seguro para linguagens desconhecidas sem lançar erro', async () => {
    const html = await renderSafeCaseStudyMarkdown('```unknownlang\n<script>alert(1)</script>\n```');
    expect(html).toContain('<pre class="shiki" tabindex="0"><code>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('bloqueia vetores XSS (script, iframe, svg, on*, javascript:, data:, protocol-relative, style="") e aplica rel="noopener noreferrer"', async () => {
    const maliciousMd = [
      '# Título rebaixado',
      '##### Subtítulo nível 5',
      '<script>alert("xss")</script>',
      '<img src="x" onerror="alert(1)" />',
      '<iframe src="https://evil.example"></iframe>',
      '<svg onload="alert(1)"></svg>',
      '<p style="color:red">Texto seguro</p>',
      '[link ruim](javascript:alert(1))',
      '[link data](data:text/html,<script>alert(1)</script>)',
      '[link proto-rel](//evil.example/phish)',
      '<a href="&#x01;https://evil.example/c0">c0</a>',
      '<a href="http&#x09;://evil.example/tab">tab</a>',
      '<a href="https:&#x09;//evil.example/tab2">tab2</a>',
      '<a href="https:evil.example/noslash">noslash</a>',
      '[Documentação](https://astro.build "Astro")',
    ].join('\n\n');

    const html = await renderSafeCaseStudyMarkdown(maliciousMd);

    expect(html).toContain('<h3>Título rebaixado</h3>');
    expect(html).toContain('<h4>Subtítulo nível 5</h4>');
    expect(html).not.toContain('<h1>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('<svg');
    expect(html).not.toContain('<img');
    expect(html).not.toMatch(/onerror|onload|javascript:|data:text\/html/i);
    expect(html).not.toMatch(/\bstyle\s*=/i);
    expect(html).not.toContain('//evil.example/phish');
    expect(html).not.toContain('https:evil.example/noslash');
    // Todo link externo remanescente DEVE carregar rel="noopener noreferrer"
    for (const anchorMatch of html.matchAll(/<a\b([^>]*)>/gi)) {
      const attrs = anchorMatch[1] ?? '';
      if (/href="https?:\/\//i.test(attrs)) {
        expect(attrs).toContain('rel="noopener noreferrer"');
        expect(attrs).toContain('target="_blank"');
      }
    }
    expect(html).toContain('Texto seguro');
    expect(html).toContain('href="https://astro.build/"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('target="_blank"');

    // Garante normalização estrita de tabindex em <pre> (WCAG 2.1.1 sem tabindex arbitrário)
    const preHtml = await renderSafeCaseStudyMarkdown(
      '<pre tabindex="5">cru</pre>\n<pre class="shiki" tabindex="9"><code>ok</code></pre>',
    );
    expect(preHtml).toContain('<pre>cru</pre>');
    expect(preHtml).not.toContain('tabindex="5"');
    expect(preHtml).not.toContain('tabindex="9"');
    expect(preHtml).toContain('<pre class="shiki" tabindex="0">');
  });

  it('renderCaseStudySections processa as 3 seções em paralelo', async () => {
    const sections = await renderCaseStudySections({
      contextProblem: 'Problema **crítico**.',
      solution: '```sql\nSELECT 1;\n```',
      resultsMetrics: '- Latência -50%',
    });

    expect(sections.contextProblemHtml).toContain('<strong>crítico</strong>');
    expect(sections.solutionHtml).toContain('<pre class="shiki" tabindex="0">');
    expect(sections.resultsMetricsHtml).toContain('<li>Latência -50%</li>');
  });
});
