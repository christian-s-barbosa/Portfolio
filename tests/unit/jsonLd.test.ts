import { describe, expect, it } from 'vitest';
import { serializeJsonLd } from '@/presentation/http/jsonLd';

describe('jsonLd.ts', () => {
  it('escapa <, >, &, U+2028 e U+2029 para impedir quebra </script> e XSS', () => {
    const malicious = {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: 'Projeto </script><script>alert("xss")</script> & teste\u2028\u2029',
    };

    const serialized = serializeJsonLd(malicious);

    expect(serialized).not.toContain('</script>');
    expect(serialized).not.toContain('<');
    expect(serialized).not.toContain('>');
    expect(serialized).not.toContain('&');
    expect(serialized).not.toContain('\u2028');
    expect(serialized).not.toContain('\u2029');
    expect(serialized).toContain('\\u003c/script\\u003e');

    // Continua sendo JSON 100% válido após parse
    expect(JSON.parse(serialized)).toEqual(malicious);
  });
});
