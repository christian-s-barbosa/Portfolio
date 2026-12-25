export interface NormalizedClientIp {
  readonly rawIp: string;
  readonly rateLimitKeyIp: string;
}

const PORT_REGEX = /^[1-9]\d{0,4}$/;
const HEXTET_REGEX = /^[0-9a-f]{1,4}$/i;

function isValidPort(rawPort: string): boolean {
  if (!PORT_REGEX.test(rawPort)) {
    return false;
  }
  const num = Number(rawPort);
  return Number.isInteger(num) && num >= 1 && num <= 65535;
}

function parseIpv4(candidate: string): string | null {
  const parts = candidate.split('.');
  if (parts.length !== 4) {
    return null;
  }
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return null;
    }
    if (part.length > 1 && part.startsWith('0')) {
      return null;
    }
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) {
      return null;
    }
    octets.push(n);
  }
  return octets.join('.');
}

function expandIpv6ToHextets(candidate: string): readonly string[] | null {
  if (candidate.length === 0 || candidate.includes('%')) {
    return null;
  }

  let input = candidate;

  // Suporta sufixo IPv4 embutido (ex.: ::ffff:203.0.113.10)
  const lastColonIdx = input.lastIndexOf(':');
  if (lastColonIdx !== -1 && input.slice(lastColonIdx + 1).includes('.')) {
    const embeddedV4 = parseIpv4(input.slice(lastColonIdx + 1));
    if (embeddedV4 === null) {
      return null;
    }
    const [a, b, c, d] = embeddedV4.split('.').map(Number) as [number, number, number, number];
    const high = ((a << 8) | b).toString(16).padStart(4, '0');
    const low = ((c << 8) | d).toString(16).padStart(4, '0');
    input = `${input.slice(0, lastColonIdx)}:${high}:${low}`;
  }

  const doubleColonParts = input.split('::');
  if (doubleColonParts.length > 2) {
    return null;
  }

  let hextets: string[];
  if (doubleColonParts.length === 2) {
    const leftRaw = doubleColonParts[0]!;
    const rightRaw = doubleColonParts[1]!;
    const left = leftRaw.length > 0 ? leftRaw.split(':') : [];
    const right = rightRaw.length > 0 ? rightRaw.split(':') : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 1) {
      return null;
    }
    hextets = [...left, ...Array<string>(missing).fill('0'), ...right];
  } else {
    hextets = input.split(':');
    if (hextets.length !== 8) {
      return null;
    }
  }

  if (hextets.length !== 8) {
    return null;
  }

  const normalized: string[] = [];
  for (const h of hextets) {
    if (!HEXTET_REGEX.test(h)) {
      return null;
    }
    normalized.push(h.toLowerCase().padStart(4, '0'));
  }

  return normalized;
}

function tryExtractIpv4MappedFromHextets(hextets: readonly string[]): string | null {
  const isMappedPrefix =
    hextets[0] === '0000' &&
    hextets[1] === '0000' &&
    hextets[2] === '0000' &&
    hextets[3] === '0000' &&
    hextets[4] === '0000' &&
    hextets[5] === 'ffff';

  if (!isMappedPrefix) {
    return null;
  }

  const high = Number.parseInt(hextets[6]!, 16);
  const low = Number.parseInt(hextets[7]!, 16);
  return `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`;
}

function buildIpv6Result(hextets: readonly string[]): NormalizedClientIp {
  // Evita que clientes IPv4-mapped compartilhem o mesmo prefixo /64 (0000:0000:0000:0000::/64)
  const mappedIpv4 = tryExtractIpv4MappedFromHextets(hextets);
  if (mappedIpv4 !== null) {
    return {
      rawIp: mappedIpv4,
      rateLimitKeyIp: mappedIpv4,
    };
  }

  return {
    rawIp: hextets.join(':'),
    rateLimitKeyIp: `${hextets[0]}:${hextets[1]}:${hextets[2]}:${hextets[3]}::/64`,
  };
}

/**
 * Normaliza o valor do cabeçalho `CloudFront-Viewer-Address` removendo porta efêmera:
 * - IPv4 (`203.0.113.10:54321` ou `203.0.113.10`) -> `{ rawIp, rateLimitKeyIp }` idênticos;
 * - IPv6 (`[2001:db8::1]:443`, `2001:0db8:...:7334:54321` ou `2001:db8::1`) ->
 *   `rawIp` completo canônico (para Turnstile `siteverify`) e `rateLimitKeyIp` em `/64` canônico
 *   (exclusivo para HMAC de rate limit/lockout).
 * Retorna `null` se ausente ou inválido.
 */
export function parseViewerAddress(
  header: string | null | undefined,
): NormalizedClientIp | null {
  if (header === null || header === undefined) {
    return null;
  }

  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return null;
  }

  // Caso 1: IPv6 entre colchetes `[ipv6]:porta` ou `[ipv6]`
  if (trimmed.startsWith('[')) {
    const closeIdx = trimmed.indexOf(']');
    if (closeIdx === -1) {
      return null;
    }
    const inside = trimmed.slice(1, closeIdx);
    const rest = trimmed.slice(closeIdx + 1);
    if (rest.length > 0) {
      if (!rest.startsWith(':') || !isValidPort(rest.slice(1))) {
        return null;
      }
    }
    const hextets = expandIpv6ToHextets(inside);
    return hextets !== null ? buildIpv6Result(hextets) : null;
  }

  const firstColon = trimmed.indexOf(':');
  const lastColon = trimmed.lastIndexOf(':');

  // Caso 2: IPv4 puro (sem `:`)
  if (firstColon === -1) {
    const ipv4 = parseIpv4(trimmed);
    return ipv4 !== null ? { rawIp: ipv4, rateLimitKeyIp: ipv4 } : null;
  }

  // Caso 3: IPv4:porta (exatamente um `:`)
  if (firstColon === lastColon) {
    const hostPart = trimmed.slice(0, firstColon);
    const portPart = trimmed.slice(firstColon + 1);
    if (!isValidPort(portPart)) {
      return null;
    }
    const ipv4 = parseIpv4(hostPart);
    return ipv4 !== null ? { rawIp: ipv4, rateLimitKeyIp: ipv4 } : null;
  }

  // Rejeita imediatamente sequências inválidas de 3+ dois-pontos (ex.: 2001:db8:::1)
  if (trimmed.includes(':::')) {
    return null;
  }

  // Caso 4: IPv6 sem colchetes.
  // Como `CloudFront-Viewer-Address` sempre anexa `:porta` (1..65535 sem zeros à esquerda),
  // tenta separar `:porta` primeiro sempre que o prefixo anterior for um IPv6 válido
  // (resolve 9-grupos, `2001:db8:85a3::8a2e:370:7334:443`, `::ffff:cb00:710a:443`, `::1:2:3:4:5:443`
  // sem quebrar IPv6 puros como `::1`, `2001:db8::1` ou 8 hextetos sem porta).
  const maybeIp = trimmed.slice(0, lastColon);
  const maybePort = trimmed.slice(lastColon + 1);
  if (isValidPort(maybePort)) {
    const strippedHextets = expandIpv6ToHextets(maybeIp);
    if (strippedHextets !== null) {
      return buildIpv6Result(strippedHextets);
    }
  }

  const directHextets = expandIpv6ToHextets(trimmed);
  if (directHextets !== null) {
    return buildIpv6Result(directHextets);
  }

  return null;
}
