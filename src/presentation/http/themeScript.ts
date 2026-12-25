export const THEME_STORAGE_KEY = 'portfolio:theme';

/**
 * Constante única (anti-FOUC) injetada em PublicLayout.astro e AdminLayout.astro
 * e usada como referência na allowlist do scripts/generate-csp-hashes.ts.
 */
export const THEME_INIT_SCRIPT =
  `(function(){try{var k='${THEME_STORAGE_KEY}';var s=localStorage.getItem(k);var t=s==='dark'||s==='light'?s:(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='light';}})();`;
