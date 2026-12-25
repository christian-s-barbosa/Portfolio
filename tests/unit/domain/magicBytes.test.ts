import { describe, expect, it } from 'vitest';
import { detectVerifiedMedia } from '@/domain/upload/magicBytes';

function asciiBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function buildFtypBox(majorBrand: string, compatBrands: readonly string[]): Uint8Array {
  const totalLength = 16 + compatBrands.length * 4;
  const buf = new Uint8Array(totalLength);
  const view = new DataView(buf.buffer);
  view.setUint32(0, totalLength, false);
  buf.set(asciiBytes('ftyp'), 4);
  buf.set(asciiBytes(majorBrand), 8);
  view.setUint32(12, 0, false); // minor version
  compatBrands.forEach((brand, index) => {
    buf.set(asciiBytes(brand), 16 + index * 4);
  });
  return buf;
}

describe('domain/upload/magicBytes.ts', () => {
  it('detecta JPEG, PNG, WebP e AVIF (major avif/avis e major mif1 com compatible avif)', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    expect(detectVerifiedMedia(jpeg, 'cover')).toEqual({
      mimeType: 'image/jpeg',
      extension: 'jpg',
    });

    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(detectVerifiedMedia(png, 'gallery')).toEqual({
      mimeType: 'image/png',
      extension: 'png',
    });

    const webp = new Uint8Array(16);
    webp.set(asciiBytes('RIFF'), 0);
    webp.set(asciiBytes('WEBP'), 8);
    expect(detectVerifiedMedia(webp, 'cover')).toEqual({
      mimeType: 'image/webp',
      extension: 'webp',
    });

    const avifDirect = buildFtypBox('avif', ['mif1', 'miaf']);
    expect(detectVerifiedMedia(avifDirect, 'cover')).toEqual({
      mimeType: 'image/avif',
      extension: 'avif',
    });

    const avifMif1 = buildFtypBox('mif1', ['miaf', 'avif', 'MA1B']);
    expect(detectVerifiedMedia(avifMif1, 'gallery')).toEqual({
      mimeType: 'image/avif',
      extension: 'avif',
    });

    const avifMiaf = buildFtypBox('miaf', ['avif']);
    expect(detectVerifiedMedia(avifMiaf, 'cover')).toEqual({
      mimeType: 'image/avif',
      extension: 'avif',
    });

    // Box ISOBMFF largesize 64-bit (declaredBoxSize === 1, header 24 bytes + 1 compat brand)
    const largesizeAvif = new Uint8Array(28);
    const lv = new DataView(largesizeAvif.buffer);
    lv.setUint32(0, 1, false);
    largesizeAvif.set(asciiBytes('ftyp'), 4);
    lv.setUint32(8, 0, false);
    lv.setUint32(12, 28, false);
    largesizeAvif.set(asciiBytes('mif1'), 16);
    lv.setUint32(20, 0, false);
    largesizeAvif.set(asciiBytes('avif'), 24);
    expect(detectVerifiedMedia(largesizeAvif, 'cover')).toEqual({
      mimeType: 'image/avif',
      extension: 'avif',
    });

    // mif1 sem compatible brand avif/avis (ex.: HEIC puro) deve ser rejeitado
    const heicOnly = buildFtypBox('mif1', ['heic', 'miaf']);
    expect(detectVerifiedMedia(heicOnly, 'cover')).toBeNull();
  });

  it('detecta PDF exclusivamente para purpose="cv" e rejeita cruzamento de propósitos', () => {
    const pdf = asciiBytes('%PDF-1.7\n%...');
    expect(detectVerifiedMedia(pdf, 'cv')).toEqual({
      mimeType: 'application/pdf',
      extension: 'pdf',
    });
    expect(detectVerifiedMedia(pdf, 'cover')).toBeNull();

    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(detectVerifiedMedia(png, 'cv')).toBeNull();
  });

  it('rejeita payloads vazios, SVG, XML, BOM+SVG e HTML malicioso (PQ-11 / EX-06)', () => {
    expect(detectVerifiedMedia(new Uint8Array(0), 'cover')).toBeNull();
    expect(detectVerifiedMedia(asciiBytes('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'cover')).toBeNull();
    expect(detectVerifiedMedia(asciiBytes('<?xml version="1.0"?><svg></svg>'), 'gallery')).toBeNull();

    const bomSvg = new Uint8Array([0xef, 0xbb, 0xbf, ...asciiBytes('  \n<SVG onload="alert(1)">')]);
    expect(detectVerifiedMedia(bomSvg, 'cover')).toBeNull();

    expect(detectVerifiedMedia(asciiBytes('<!DOCTYPE html><script>alert(1)</script>'), 'cv')).toBeNull();

    // Polyglots HTML/SVG tentando forjar `ftyp` no offset 4
    expect(
      detectVerifiedMedia(
        asciiBytes('<!--ftypavif\x00\x00\x00\x00--><svg onload="alert(1)"></svg>'),
        'cover',
      ),
    ).toBeNull();
    expect(
      detectVerifiedMedia(
        asciiBytes('<a  ftypavif\x00\x00\x00\x00 href="javascript:alert(1)">x</a>'),
        'cover',
      ),
    ).toBeNull();
    expect(
      detectVerifiedMedia(
        asciiBytes('ABCDftypmif1\x00\x00\x00\x00avif<script>alert(1)</script>'),
        'cover',
      ),
    ).toBeNull();

    // size === 0 inválido em ftyp AVIF (evita varredura irrestrita de 4096 bytes)
    const zeroSizeFtyp = new Uint8Array(32);
    zeroSizeFtyp.set(asciiBytes('ftypmif1'), 4);
    zeroSizeFtyp.set(asciiBytes('avif'), 24);
    expect(detectVerifiedMedia(zeroSizeFtyp, 'cover')).toBeNull();
  });
});
