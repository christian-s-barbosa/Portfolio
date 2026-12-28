import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

const siteUrl = process.env.SITE_URL ?? 'https://christian-s-barbosa.github.io';
const siteBase = process.env.SITE_BASE ?? '/Portfolio';

export default defineConfig({
  output: 'static',
  site: siteUrl,
  base: siteBase,
  build: {
    inlineStylesheets: 'never',
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      assetsInlineLimit: 0,
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  },
});
