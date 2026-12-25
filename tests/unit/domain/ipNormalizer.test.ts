import { describe, expect, it } from 'vitest';
import { parseViewerAddress } from '@/domain/security/ipNormalizer';

describe('domain/security/ipNormalizer.ts', () => {
  it('extrai IPv4 com e sem porta efêmera', () => {
    expect(parseViewerAddress('203.0.113.10:54321')).toEqual({
      rawIp: '203.0.113.10',
      rateLimitKeyIp: '203.0.113.10',
    });
    expect(parseViewerAddress('198.51.100.7')).toEqual({
      rawIp: '198.51.100.7',
      rateLimitKeyIp: '198.51.100.7',
    });
  });

  it('normaliza IPv6 completo do CloudFront e colchetes preservando rawIp completo e reduzindo rateLimitKeyIp para /64', () => {
    const clientA = parseViewerAddress('2001:0db8:85a3:0000:0000:8a2e:0370:7334:46532');
    const clientB = parseViewerAddress('[2001:db8:85a3::9999]:443');

    expect(clientA).toEqual({
      rawIp: '2001:0db8:85a3:0000:0000:8a2e:0370:7334',
      rateLimitKeyIp: '2001:0db8:85a3:0000::/64',
    });
    expect(clientB).toEqual({
      rawIp: '2001:0db8:85a3:0000:0000:0000:0000:9999',
      rateLimitKeyIp: '2001:0db8:85a3:0000::/64',
    });
    expect(clientA?.rawIp).not.toBe(clientB?.rawIp);
    expect(clientA?.rateLimitKeyIp).toBe(clientB?.rateLimitKeyIp);

    // Compactado com porta > 4 dígitos e com porta <= 9999
    expect(parseViewerAddress('2001:db8::1:54321')).toEqual({
      rawIp: '2001:0db8:0000:0000:0000:0000:0000:0001',
      rateLimitKeyIp: '2001:0db8:0000:0000::/64',
    });
    expect(parseViewerAddress('2001:db8:85a3::8a2e:370:7334:443')).toEqual({
      rawIp: '2001:0db8:85a3:0000:0000:8a2e:0370:7334',
      rateLimitKeyIp: '2001:0db8:85a3:0000::/64',
    });

    // Mesmo cliente IPv6 comprimido com portas 443 e 54321 deve gerar idênticos rawIp e /64
    expect(parseViewerAddress('::1:2:3:4:5:443')).toEqual(
      parseViewerAddress('::1:2:3:4:5:54321'),
    );

    // IPv6 puros sem porta continuam aceitos
    expect(parseViewerAddress('::1')).toEqual({
      rawIp: '0000:0000:0000:0000:0000:0000:0000:0001',
      rateLimitKeyIp: '0000:0000:0000:0000::/64',
    });
    expect(parseViewerAddress('2001:db8::1')).toEqual({
      rawIp: '2001:0db8:0000:0000:0000:0000:0000:0001',
      rateLimitKeyIp: '2001:0db8:0000:0000::/64',
    });
  });

  it('converte IPv4-mapped IPv6 para IPv4 canônico evitando colisão global no prefixo /64 zero', () => {
    expect(parseViewerAddress('::ffff:203.0.113.10:54321')).toEqual({
      rawIp: '203.0.113.10',
      rateLimitKeyIp: '203.0.113.10',
    });
    expect(parseViewerAddress('[::ffff:198.51.100.42]:443')).toEqual({
      rawIp: '198.51.100.42',
      rateLimitKeyIp: '198.51.100.42',
    });
    expect(parseViewerAddress('::ffff:cb00:710a:443')).toEqual({
      rawIp: '203.0.113.10',
      rateLimitKeyIp: '203.0.113.10',
    });
  });

  it('retorna null para cabeçalhos ausentes, portas 0/com zeros à esquerda ou malformados', () => {
    expect(parseViewerAddress(null)).toBeNull();
    expect(parseViewerAddress(undefined)).toBeNull();
    expect(parseViewerAddress('   ')).toBeNull();
    expect(parseViewerAddress('nao-e-um-ip')).toBeNull();
    expect(parseViewerAddress('999.0.0.1:80')).toBeNull();
    expect(parseViewerAddress('203.0.113.10:0')).toBeNull();
    expect(parseViewerAddress('203.0.113.10:00080')).toBeNull();
    expect(parseViewerAddress('203.0.113.10:99999')).toBeNull();
    expect(parseViewerAddress('2001:0db8:0000:0000:0000:0000:0000:0001:0002')).toBeNull();
    expect(parseViewerAddress('2001:db8:::1')).toBeNull();
    expect(parseViewerAddress('[2001:db8::1')).toBeNull();
    expect(parseViewerAddress('fe80::1%eth0')).toBeNull();
  });
});
