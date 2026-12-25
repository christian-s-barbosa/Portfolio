/**
 * Serializa dados estruturados JSON-LD de forma segura para injeção em
 * `<script type="application/ld+json">`, escapando `<`, `>`, `&`, `\u2028` e `\u2029`
 * para impedir quebra de tag `</script>` e injeção XSS (EX-05).
 */
export function serializeJsonLd(data: unknown): string {
  const raw = JSON.stringify(data) ?? 'null';
  return raw
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
