export function normalizeBasePath(rawBase: string | undefined): string {
  if (rawBase === undefined || rawBase.trim().length === 0 || rawBase.trim() === '/') {
    return '/';
  }
  const trimmed = rawBase.trim().replace(/^\/+|\/+$/g, '');
  return trimmed.length === 0 ? '/' : `/${trimmed}/`;
}

/**
 * Prefixa rotas e assets locais com o `BASE_URL` do Astro (ex.: `/Portfolio/` no GitHub Pages
 * ou `/` em domínio próprio), preservando URLs externas (`http(s)://`, `mailto:`) e âncoras puras (`#...`).
 */
export function withBase(
  targetPath: string,
  rawBase: string | undefined = import.meta.env.BASE_URL,
): string {
  if (
    targetPath.startsWith('http://') ||
    targetPath.startsWith('https://') ||
    targetPath.startsWith('mailto:') ||
    targetPath.startsWith('#')
  ) {
    return targetPath;
  }

  const base = normalizeBasePath(rawBase);

  if (targetPath === '/' || targetPath === '') {
    return base;
  }

  if (targetPath.startsWith('/#')) {
    return `${base}${targetPath.slice(1)}`;
  }

  const cleanTarget = targetPath.replace(/^\/+/, '');
  return `${base}${cleanTarget}`;
}

export function resolveAbsoluteAssetUrl(
  siteBaseUrl: string,
  assetUrl: string,
): string {
  if (assetUrl.startsWith('http://') || assetUrl.startsWith('https://')) {
    return assetUrl;
  }
  const cleanSite = siteBaseUrl.replace(/\/+$/, '');
  const cleanAsset = assetUrl.replace(/^\/+/, '');
  return `${cleanSite}/${cleanAsset}`;
}
