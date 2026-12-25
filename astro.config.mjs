import node from '@astrojs/node';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  output: 'server',
  adapter: node({
    mode: 'middleware',
  }),
  integrations: [react()],
  security: {
    // CloudFront Origin Request Policy omite o cabeçalho Host para a Lambda Function URL.
    // A proteção CSRF é assumida integralmente pelo csrfGuard.ts baseado em PUBLIC_SITE_URL.
    checkOrigin: false,
  },
  build: {
    // Garante 100% do CSS em arquivos externos imutáveis /_astro/*.css,
    // preservando style-src-elem 'self' nas páginas sem ilhas React.
    inlineStylesheets: 'never',
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Impede o Vite de inlinar fontes .woff2 (< 4 KB) como data:font/woff2;base64,...,
      // garantindo conformidade estrita com font-src 'self' na CSP.
      assetsInlineLimit: 0,
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  },
});
