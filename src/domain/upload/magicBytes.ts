import type { UploadPurpose, VerifiedMediaKind } from '@/domain/upload/uploadTypes';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const MAX_FTYP_BOX_SIZE = 4096;
const AVIF_COMPATIBLE_MAJOR_BRANDS = new Set(['mif1', 'msf1', 'miaf']);

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  if (start < 0 || start + length > bytes.byteLength) {
    return '';
  }
  let out = '';
  for (let i = start; i < start + length; i += 1) {
    out += String.fromCharCode(bytes[i]!);
  }
  return out;
}

function startsWithBytes(bytes: Uint8Array, expected: readonly number[]): boolean {
  if (bytes.byteLength < expected.length) {
    return false;
  }
  for (let i = 0; i < expected.length; i += 1) {
    if (bytes[i] !== expected[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Detecta explicitamente cargas textuais XML/SVG/HTML/comentários (inclusive com BOM UTF-8
 * e whitespace) para garantir bloqueio absoluto de SVG/HTML em uploads (PQ-11 / EX-06).
 */
function looksLikeSvgOrMarkup(bytes: Uint8Array): boolean {
  let offset = 0;
  // Ignora BOM UTF-8 (EF BB BF)
  if (
    bytes.byteLength >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  ) {
    offset = 3;
  }
  while (
    offset < bytes.byteLength &&
    (bytes[offset] === 0x20 ||
      bytes[offset] === 0x09 ||
      bytes[offset] === 0x0a ||
      bytes[offset] === 0x0d)
  ) {
    offset += 1;
  }

  const head = readAscii(bytes, offset, Math.min(32, bytes.byteLength - offset)).toLowerCase();
  return (
    head.startsWith('<svg') ||
    head.startsWith('<?xml') ||
    head.startsWith('<!--') ||
    head.startsWith('<!doctype') ||
    head.startsWith('<html') ||
    head.startsWith('<script')
  );
}

function isJpeg(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}

function isPng(bytes: Uint8Array): boolean {
  return startsWithBytes(bytes, PNG_SIGNATURE);
}

function isWebp(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 12 &&
    readAscii(bytes, 0, 4) === 'RIFF' &&
    readAscii(bytes, 8, 4) === 'WEBP'
  );
}

/**
 * Detecta AVIF via box ISOBMFF `ftyp` estrito (ISO/IEC 14496-12):
 * - Rejeita size === 0 (inválido para ftyp em AVIF) e exige tamanho múltiplo de 4 e <= 4096
 *   (e <= bytes.byteLength quando o prefixo é menor que 4096), bloqueando polyglots ASCII/HTML;
 * - Suporta box padrão (size >= 16) e largesize 64-bit (size === 1, header 24 bytes);
 * - Aceita major brand `avif`/`avis` e também `mif1`/`msf1`/`miaf` com compatible brand `avif`/`avis`.
 */
function isAvif(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 16 || readAscii(bytes, 4, 4) !== 'ftyp') {
    return false;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const declaredBoxSize = view.getUint32(0, false);

  let boxSize: number;
  let majorBrandOffset: number;
  let compatBrandsOffset: number;

  if (declaredBoxSize === 1) {
    // Box size estendido de 64 bits (largesize): [4B=1][4B='ftyp'][8B largesize][4B major][4B minor][compat...]
    if (bytes.byteLength < 24) {
      return false;
    }
    const sizeHigh = view.getUint32(8, false);
    const sizeLow = view.getUint32(12, false);
    if (sizeHigh !== 0 || sizeLow < 24 || sizeLow > MAX_FTYP_BOX_SIZE || sizeLow % 4 !== 0) {
      return false;
    }
    boxSize = sizeLow;
    majorBrandOffset = 16;
    compatBrandsOffset = 24;
  } else {
    if (
      declaredBoxSize < 16 ||
      declaredBoxSize > MAX_FTYP_BOX_SIZE ||
      declaredBoxSize % 4 !== 0
    ) {
      return false;
    }
    boxSize = declaredBoxSize;
    majorBrandOffset = 8;
    compatBrandsOffset = 16;
  }

  // Se o buffer recebido não foi truncado em 4096 bytes, o box ftyp não pode exceder o arquivo
  if (bytes.byteLength < MAX_FTYP_BOX_SIZE && boxSize > bytes.byteLength) {
    return false;
  }

  const boxLimit = Math.min(bytes.byteLength, boxSize);
  const majorBrand = readAscii(bytes, majorBrandOffset, 4);
  if (majorBrand === 'avif' || majorBrand === 'avis') {
    return true;
  }

  if (!AVIF_COMPATIBLE_MAJOR_BRANDS.has(majorBrand)) {
    return false;
  }

  for (let offset = compatBrandsOffset; offset + 4 <= boxLimit; offset += 4) {
    const compatBrand = readAscii(bytes, offset, 4);
    if (compatBrand === 'avif' || compatBrand === 'avis') {
      return true;
    }
  }

  return false;
}

function isPdf(bytes: Uint8Array): boolean {
  return bytes.byteLength >= 5 && readAscii(bytes, 0, 5) === '%PDF-';
}

/**
 * Detector puro de tipo real de mídia baseado exclusivamente em magic bytes (até 4096 bytes).
 * Retorna `null` para payloads vazios, SVG/XML/HTML ou tipos incompatíveis com `purpose`.
 */
export function detectVerifiedMedia(
  prefixBytes: Uint8Array,
  purpose: UploadPurpose,
): VerifiedMediaKind | null {
  if (prefixBytes.byteLength === 0) {
    return null;
  }

  if (looksLikeSvgOrMarkup(prefixBytes)) {
    return null;
  }

  if (purpose === 'cv') {
    return isPdf(prefixBytes) ? { mimeType: 'application/pdf', extension: 'pdf' } : null;
  }

  if (isJpeg(prefixBytes)) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }
  if (isPng(prefixBytes)) {
    return { mimeType: 'image/png', extension: 'png' };
  }
  if (isWebp(prefixBytes)) {
    return { mimeType: 'image/webp', extension: 'webp' };
  }
  if (isAvif(prefixBytes)) {
    return { mimeType: 'image/avif', extension: 'avif' };
  }

  return null;
}
