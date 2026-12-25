import { z } from 'zod';

export const MAX_CV_BYTES = 5_242_880; // 5 MB
export const DEFAULT_CV_FILENAME = 'curriculo.pdf';

export interface CvRecord {
  readonly key: string;
  readonly url: string;
  readonly fileName: string;
  readonly sizeBytes: number;
  readonly updatedAt: string;
}

export const cvRecordSchema = z.object({
  key: z.string().trim().regex(/^cv\/[a-z0-9-]+\.pdf$/i, 'Chave de CV inválida.'),
  url: z
    .string()
    .trim()
    .max(2048, 'URL de CV excede o limite de 2048 caracteres.')
    .pipe(z.url())
    .refine((val) => new URL(val).protocol === 'https:', {
      message: 'URL de CV deve usar https://.',
    }),
  fileName: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().min(1).max(MAX_CV_BYTES),
  updatedAt: z.iso.datetime(),
});

/**
 * Sanitiza o nome original do arquivo PDF para exibição/download seguro,
 * removendo caminhos, caracteres de controle e garantindo extensão `.pdf`
 * com fallback determinístico `'curriculo.pdf'`.
 */
export function sanitizeCvFileName(rawName?: string | null): string {
  if (rawName === undefined || rawName === null) {
    return DEFAULT_CV_FILENAME;
  }

  const baseName = rawName.split(/[\\/]/).pop() ?? '';
  const withoutExt = baseName.replace(/\.pdf$/i, '');
  const safeStem = withoutExt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._ -]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 110)
    .replace(/[.-]+$/g, '');

  if (safeStem.length === 0) {
    return DEFAULT_CV_FILENAME;
  }

  return `${safeStem}.pdf`;
}
