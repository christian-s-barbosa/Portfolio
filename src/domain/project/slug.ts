export const SLUG_MIN_LENGTH = 2;
export const SLUG_MAX_LENGTH = 80;
export const SLUG_FALLBACK = 'projeto';
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidSlug(slug: string): boolean {
  return (
    slug.length >= SLUG_MIN_LENGTH &&
    slug.length <= SLUG_MAX_LENGTH &&
    SLUG_PATTERN.test(slug)
  );
}

/**
 * Normaliza um texto arbitrário para slug de URL canônico:
 * NFD -> remove diacríticos -> minúsculas -> [a-z0-9-] -> colapsa hífens -> trunca em 80 chars.
 * Se o resultado ficar vazio ou menor que 2 chars (ex.: título apenas com símbolos),
 * aplica o fallback determinístico `'projeto'`.
 */
export function normalizeSlug(raw: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  const truncated = cleaned.slice(0, SLUG_MAX_LENGTH).replace(/-+$/g, '');

  if (truncated.length < SLUG_MIN_LENGTH) {
    return SLUG_FALLBACK;
  }

  return truncated;
}

/**
 * Gera sugestão determinística de desambiguação para conflito 409 SLUG_CONFLICT,
 * truncando a base para `80 - suffix.length` antes de anexar `-<n>` para garantir
 * sempre `suggestedSlug.length <= 80` e formato válido.
 */
export function generateUniqueSuggestion(baseSlug: string, suffix: number): string {
  const safeSuffixNum = Number.isSafeInteger(suffix) && suffix >= 2 ? suffix : 2;
  const suffixPart = `-${safeSuffixNum}`;
  const normalizedBase = normalizeSlug(baseSlug);
  const maxBaseLength = Math.max(1, SLUG_MAX_LENGTH - suffixPart.length);

  let trimmedBase = normalizedBase.slice(0, maxBaseLength).replace(/-+$/g, '');
  if (trimmedBase.length === 0) {
    trimmedBase = 'p';
  }

  return `${trimmedBase}${suffixPart}`;
}
