import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default [
  {
    ignores: [
      'dist/**',
      '.astro/**',
      'node_modules/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      '.lambda-stage/**',
      'infra/**',
      'doc/**',
      '.opencode/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
    },
  },
  {
    files: ['src/env.d.ts'],
    rules: {
      '@typescript-eslint/triple-slash-reference': 'off',
    },
  },
  // Fronteira 1: src/domain/* — Domínio puro (zero I/O, zero SDK, zero camadas externas)
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/application/*',
                '@/infrastructure/*',
                '@/presentation/*',
                '@/pages/*',
                '@/server/*',
                '**/application/**',
                '**/infrastructure/**',
                '**/presentation/**',
                '**/pages/**',
                '**/server/**',
                '@aws-sdk/*',
                'astro:*',
                'node:http',
                'node:https',
                'node:fs',
                'node:fs/*',
                'node:net',
                'node:child_process',
                'http',
                'https',
                'fs',
                'fs/*',
                'net',
                'child_process',
              ],
              message:
                'Camada domain/ é pura: não pode importar application/, infrastructure/, presentation/, SDKs externos, astro:* ou I/O de rede/disco.',
            },
          ],
        },
      ],
    },
  },
  // Fronteira 2: src/application/* — Casos de uso e portas (depende apenas de domain/ e application/)
  {
    files: ['src/application/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/infrastructure/*',
                '@/presentation/*',
                '@/pages/*',
                '@/server/*',
                '**/infrastructure/**',
                '**/presentation/**',
                '**/pages/**',
                '**/server/**',
                '@aws-sdk/*',
                'astro:*',
                'node:http',
                'node:https',
                'http',
                'https',
              ],
              message:
                'Camada application/ depende apenas de domain/ e application/ports/: proibido importar infrastructure/, presentation/ ou SDKs concretos.',
            },
          ],
        },
      ],
    },
  },
  // Fronteira 3: src/infrastructure/* — Adaptadores concretos (proibido importar presentation/ ou pages/)
  {
    files: ['src/infrastructure/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/presentation/*',
                '@/pages/*',
                '@/server/*',
                '**/presentation/**',
                '**/pages/**',
                '**/server/**',
              ],
              message:
                'Camada infrastructure/ não pode importar presentation/, pages/ ou server/.',
            },
          ],
        },
      ],
    },
  },
  // Fronteira 4: src/presentation/* — UI, HTTP helpers e ilhas (proibido importar infrastructure/, pages/ ou server/)
  {
    files: ['src/presentation/**/*.{ts,tsx,astro}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/infrastructure/*',
                '@/pages/*',
                '@/server/*',
                '**/infrastructure/**',
                '**/pages/**',
                '**/server/**',
                '@aws-sdk/*',
              ],
              message:
                'Camada presentation/ não pode importar infrastructure/, pages/, server/ ou @aws-sdk/* diretamente; receba dependências injetadas a partir dos entrypoints.',
            },
          ],
        },
      ],
    },
  },
  // Fronteira 5: src/pages/* e src/middleware.ts — Podem consumir apenas container.ts da infrastructure/
  {
    files: ['src/pages/**/*.{ts,tsx,astro}', 'src/middleware.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/infrastructure/*',
                '!@/infrastructure/container',
                '**/infrastructure/**',
                '!**/infrastructure/container',
                '@aws-sdk/*',
              ],
              message:
                'pages/ e middleware.ts devem acessar infraestrutura exclusivamente via composition root (@/infrastructure/container).',
            },
          ],
        },
      ],
    },
  },
];
