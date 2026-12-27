export const PUBLIC_SSR_CACHE_CONTROL =
  'public, max-age=0, s-maxage=60, stale-while-revalidate=180, stale-if-error=300';

export const NO_STORE_CACHE_CONTROL = 'no-store';
export const NOINDEX_ROBOTS_HEADER = 'noindex, nofollow';

export function buildPublicSsrHeaders(
  contentType = 'text/html; charset=utf-8',
): Record<string, string> {
  return {
    'Content-Type': contentType,
    'Cache-Control': PUBLIC_SSR_CACHE_CONTROL,
  };
}

export function buildNoStoreNoIndexHeaders(
  contentType = 'application/json; charset=utf-8',
): Record<string, string> {
  return {
    'Content-Type': contentType,
    'Cache-Control': NO_STORE_CACHE_CONTROL,
    'X-Robots-Tag': NOINDEX_ROBOTS_HEADER,
  };
}
