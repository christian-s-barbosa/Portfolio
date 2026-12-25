---
tipo: spec
feature: f5-1-fundacao-ssr
fase: 5
data: 2026-12-25
status: validado
---

# Spec — F5.1: Fundação Astro SSR, Tokens Visuais e Borda HTTP

> **Status:** `validado` · **Fase:** 5 (Desenvolvimento) · **Branch:** `feat/f5-1-fundacao-ssr`
> **Referências:** [[04-design-modulos]], [[DESIGN]], [[03-arquitetura]]

---

## 1. Spec (O Quê)

### Objetivo
Estabelecer a fundação executável do monolito modular do `Portfolio` em Astro SSR (`output: 'server'`, `@astrojs/node` em `mode: 'middleware'`) com:
1. Toolchain estrita (TypeScript, ESLint com regras de fronteira entre camadas, Tailwind CSS v4, Vitest + coverage V8).
2. Sistema visual completo de [[DESIGN]] (tokens simétricos Light + Dark, fontes self-hosted `@fontsource-variable/inter` e `@fontsource-variable/jetbrains-mono`, base tipográfica/acessibilidade, classes Shiki `.tok-*` sem inline styles e script anti-FOUC `THEME_INIT_SCRIPT`).
3. Núcleo de configuração, segredos, erros e logging seguro (`AppError`, `env.ts`, `ssmSecretsProvider.ts` com singleton compartilhado via `Symbol.for`, `logger.ts` com redação obrigatória de segredos/PII e `container.ts`).
4. Borda HTTP endurecida (`src/server/server.ts`, empacotado para `dist/server/server.mjs`), pipeline base de cabeçalhos de segurança e tratamento de erros (`src/middleware.ts`, `cspBuilder.ts`, `errorMapper.ts`, `jsonLd.ts`) e extrator determinístico pós-build de hashes CSP (`scripts/generate-csp-hashes.ts` → `dist/server/csp-hashes.json`) validado sobre rotas SSR mínimas representativas (`/`, `/projetos`, `/projetos/[slug]`, `/admin/login`).

### Fora de Escopo (F5.1)
- Regras completas de domínio de projetos, magic bytes, Markdown/Shiki completo e normalizador de IP (escopo de `F5.2`).
- Adaptadores concretos DynamoDB, R2, Resend, Turnstile, CloudFront e `csrfGuard`/`adminAuthGuard` completos (escopo de `F5.3`).
- UI definitiva das páginas públicas e do painel `/admin` (escopo de `F5.4` e `F5.5`). Nesta feature criam-se apenas layouts base (`PublicLayout.astro`, `AdminLayout.astro`), rotas representativas mínimas e stubs enxutos de ilhas (`ContactFormIsland.tsx`, `AdminLoginIsland.tsx`) suficientes para validar o build SSR, `inlineStylesheets: 'never'` e a extração determinística de `csp-hashes.json`.

### Critérios de Aceite Verificáveis
- **CA-01 (Astro SSR & Diretivas obrigatórias):** `astro.config.mjs` configura `output: 'server'`, `@astrojs/node` com `mode: 'middleware'`, `@astrojs/react`, `@tailwindcss/vite`, `security: { checkOrigin: false }` e `build: { inlineStylesheets: 'never' }`.
- **CA-02 (TypeScript & Fronteiras de Camada):** `tsconfig.json` ativa `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true` e `verbatimModuleSyntax: true`; `eslint.config.mjs` bloqueia imports violando a direção unidirecional `domain` ← `application` ← `infrastructure` / `presentation` (`no-restricted-imports`).
- **CA-03 (Sistema Visual & Fontes Self-Hosted):** `tokens.css`, `global.css` e `shiki.css` implementam 100% dos tokens simétricos Light/Dark de [[DESIGN]] (incluindo `--color-bg-alt`, `--color-grid-line`, `--color-hero-glow`, `--color-danger-solid`, `--color-accent-text-hover`, `--code-*`), carregam `Inter Variable` e `JetBrains Mono Variable` via `@fontsource-variable/*` (zero Google Fonts externo), aplicam `scroll-behavior: smooth` + `prefers-reduced-motion: reduce` e `.tok-*` sem atributos `style=""`.
- **CA-04 (Configuração, SSM Singleton e Logger Redigido):**
  - `env.ts` valida via Zod todas as variáveis não-sensíveis especificadas em [[04-design-modulos#Configuração de ambiente não-sensível (`src/infrastructure/config/env.ts`)]].
  - `ssmSecretsProvider.ts` realiza no máximo **1 `GetParameter`** por processo via singleton em `globalThis[Symbol.for('portfolio.secretsProvider')]`, valida o JSON com Zod e lança `AppError('SERVICE_UNAVAILABLE')` em falha transitória.
  - `logger.ts` emite JSON estruturado com redação recursiva obrigatória de cabeçalhos/campos sensíveis e PII (`Cookie`, `Set-Cookie`, `Authorization`, `X-Origin-Verify`, `password*`, `rawSessionToken`, `rawToken`, `turnstileToken`, segredos `AppSecrets`, `rawIp`, `email`, `name`, `message`).
- **CA-05 (Borda `server.ts` / `dist/server/server.mjs`):**
  - Escuta em `HOST ?? '127.0.0.1'` e `PORT ?? 8080`.
  - `GET /healthz` responde `200 OK` `{ "status": "ok" }` (`Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex, nofollow`) **somente** quando `remoteAddress` ∈ `{'127.0.0.1', '::1', '::ffff:127.0.0.1'}` e **nenhum** dos cabeçalhos `x-forwarded-for`, `cloudfront-viewer-address`, `x-forwarded-proto`, `x-amzn-trace-id` está presente; caso contrário cai na validação de `X-Origin-Verify` (retornando `403` sem header válido).
  - Valida `X-Origin-Verify` contra `originVerifyCurrent` e `originVerifyPrevious` usando digests `SHA-256` de 32 bytes + `crypto.timingSafeEqual` (sem `RangeError`); retorna `503` em falha transitória do SSM; bypass somente quando `NODE_ENV` é `development` ou `test`.
  - Serve arquivos estáticos de `dist/client/` somente após `X-Origin-Verify` válido, com `decodeURIComponent` em `try/catch` (`400`), rejeição de `\0`, verificação `resolved.startsWith(clientDir + path.sep)` e `stat.isFile()`; aplica `public, max-age=31536000, immutable` em `/_astro/*` e `public, max-age=86400, s-maxage=86400` em `public/*`, ambos com `X-Content-Type-Options: nosniff`.
  - Delega demais requisições ao `handler` do Astro (`dist/server/entry.mjs`).
- **CA-06 (CSP Determinística Pós-Build & Segurança HTTP):**
  - `scripts/generate-csp-hashes.ts` roda no `npm run build` com `NODE_ENV=test` e `CSP_HASH_EXTRACTION_MODE=1` (explicitamente recusado se `NODE_ENV === 'production'`), renderiza `/`, `/projetos`, `/projetos/stub-slug` e `/admin/login` via `dist/server/entry.mjs`, ignora `<script type="application/ld+json">`, valida a allowlist estrita de blocos inline (apenas `THEME_INIT_SCRIPT` + `<astro-island>` script/style + snippets `self.Astro.visible` / `self.Astro.load`; zero `<style>` inline em `/projetos` e `/projetos/stub-slug`) e grava `dist/server/csp-hashes.json`.
  - `cspBuilder.ts` monta os 3 perfis exatos de [[04-design-modulos]] (`publicHome` com `style-src-attr 'unsafe-inline'` restrito a `/`, `publicStatic` com `style-src-attr 'none'`, `admin` com `R2_ACCOUNT_ID` e `blob:`) e falha fechado (*fail-closed*) em `production` se `csp-hashes.json` faltar ou estiver inválido.
  - `jsonLd.ts` implementa `serializeJsonLd` escapando `<`, `>`, `&`, `\u2028`, `\u2029` (garantindo `<` → `\u003c`).
  - `middleware.ts` envolve `next()` em `try/catch` via `errorMapper.ts` e aplica cabeçalhos de segurança (`CSP`, `HSTS`, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `no-store`/`noindex` em erros, `/api/**` e `/admin/**`).
- **CA-07 (Convenções, Registro Vivo e CI desde cedo):**
  - `doc/vault/engenharia-software/05-desenvolvimento.md` criado no formato `por-feature`, registrando convenções de código (arquitetura, código seguro e A11y/SEO), pipeline de CI, mapa `Feature → RF/RNF → Módulos (Fase 4)` e tabela de decisões/desvios rastreados à Fase 4.
  - `.github/workflows/ci.yml` configurado para rodar em todo `push`/`pull_request`: `npm ci`, `build`, `typecheck`, `lint`, `test:coverage`, `npm audit --audit-level=high` e `npm run security:scan` (`scripts/security-scan.ts`, varredura de segredos e antipadrões SAST).
- **CA-08 (Qualidade & Gates):** `npm.cmd run build`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test:coverage`, `npm.cmd run security:scan`, `npm.cmd audit --audit-level=high` e auditoria `revisor` passam integralmente sem violações.

---

## 2. Plano (O Como)

### Dependências
- **Produção:** `astro`, `@astrojs/node`, `@astrojs/react`, `react`, `react-dom`, `tailwindcss`, `@tailwindcss/vite`, `zod`, `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`, `@aws-sdk/client-ssm`.
- **Desenvolvimento:** `typescript`, `esbuild`, `tsx`, `vitest`, `@vitest/coverage-v8`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-astro`, `@types/node`, `@types/react`, `@types/react-dom`.

### Pipeline de Build (`package.json`)
1. `astro build` → gera `dist/client/` e `dist/server/entry.mjs`.
2. `esbuild src/server/server.ts --bundle --platform=node --format=esm --target=node22 --outfile=dist/server/server.mjs --external:./entry.mjs` → gera bootstrap executável `dist/server/server.mjs` importando `./entry.mjs` em runtime.
3. `tsx scripts/generate-csp-hashes.ts` (com `NODE_ENV=test` e `CSP_HASH_EXTRACTION_MODE=1`) → renderiza as rotas representativas SSR *in-memory*, valida allowlist inline e gera `dist/server/csp-hashes.json`.

### Mapa de Arquivos a Criar
- Configuração raiz: `package.json`, `tsconfig.json`, `astro.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `.env.example`, `src/env.d.ts`, `public/favicon.svg`.
- Domínio & Portas base: `src/domain/errors/appError.ts`, `src/application/ports/secretsProviderPort.ts`, `src/application/ports/systemPorts.ts`.
- Infraestrutura base: `src/infrastructure/config/env.ts`, `src/infrastructure/config/ssmSecretsProvider.ts`, `src/infrastructure/logging/logger.ts`, `src/infrastructure/container.ts`.
- Apresentação & HTTP: `src/presentation/styles/tokens.css`, `src/presentation/styles/global.css`, `src/presentation/styles/shiki.css`, `src/presentation/http/themeScript.ts`, `src/presentation/http/jsonLd.ts`, `src/presentation/http/errorMapper.ts`, `src/presentation/http/cspBuilder.ts`, `src/presentation/layouts/PublicLayout.astro`, `src/presentation/layouts/AdminLayout.astro`, `src/presentation/components/islands/ContactFormIsland.tsx`, `src/presentation/components/islands/AdminLoginIsland.tsx`.
- Rotas & Servidor: `src/middleware.ts`, `src/server/server.ts`, `src/pages/index.astro`, `src/pages/projetos/index.astro`, `src/pages/projetos/[slug].astro`, `src/pages/admin/login.astro`, `scripts/generate-csp-hashes.ts`.
- Testes: `tests/unit/env.test.ts`, `tests/unit/ssmSecretsProvider.test.ts`, `tests/unit/logger.test.ts`, `tests/unit/jsonLd.test.ts`, `tests/unit/cspBuilder.test.ts`, `tests/unit/errorMapper.test.ts`, `tests/integration/server.test.ts`, `tests/integration/cspHashes.test.ts`.

---

## 3. Tarefas e Definition of Done (DoD)

| ID | Tarefa | Definition of Done (DoD) |
|----|--------|--------------------------|
| **T1** | Configurar `package.json`, `tsconfig.json`, `astro.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `.env.example` e instalar dependências | `npm.cmd install` conclui sem erros, `tsconfig` contém todas as 4 flags estritas, `astro.config.mjs` tem `mode: 'middleware'`, `checkOrigin: false` e `inlineStylesheets: 'never'`, e ESLint valida fronteiras de camada |
| **T2** | Implementar `AppError`, portas (`SecretsProviderPort`, `LoggerPort`), `env.ts`, `ssmSecretsProvider.ts`, `logger.ts` e `container.ts` | Singleton `Symbol.for` garantido, redação recursiva de segredos/PII ativa e modo stub estritamente bloqueado em `production` |
| **T3** | Implementar tokens visuais (`tokens.css`, `global.css`, `shiki.css`), `themeScript.ts`, `jsonLd.ts`, `errorMapper.ts`, `cspBuilder.ts` e `middleware.ts` | 100% dos tokens Light/Dark de [[DESIGN]] presentes, fontes `@fontsource-variable/*` importadas, `serializeJsonLd` escapa `<` e `cspBuilder` aplica os 3 perfis de rota com fail-closed em `production` |
| **T4** | Implementar `PublicLayout.astro`, `AdminLayout.astro`, stubs de ilhas/rotas representativas, `src/server/server.ts` e `scripts/generate-csp-hashes.ts` | `npm.cmd run build` gera `dist/client/`, `dist/server/entry.mjs`, `dist/server/server.mjs` e `dist/server/csp-hashes.json` válido com zero `<style>` inline em `/projetos` e `/projetos/stub-slug` |
| **T5** | Escrever testes Vitest unitários e de integração cobrindo segurança, borda HTTP e CSP | Todos os cenários de CA-04, CA-05 e CA-06 testados (incluindo `/healthz` loopback vs proxy headers, `X-Origin-Verify` current/previous/invalid/SSM 503, path traversal, cache headers estáticos, redação de logs, JSON-LD XSS e `csp-hashes.json`) |
| **T6** | Configurar CI (`.github/workflows/ci.yml` + `scripts/security-scan.ts`) e abrir registro vivo `05-desenvolvimento.md` (`por-feature`) | Workflow CI cobre build, typecheck, lint, testes+cobertura, `npm audit` e varredura de segredos/SAST; `05-desenvolvimento.md` registra convenções, mapa de features e desvios |
| **T7** | Rodar gates `verificar` e `revisor` (2 revisores independentes) e validar a spec | Build, `typecheck`, `lint`, testes+cobertura, `security:scan`, `npm audit` e ambos os revisores com **PASS**; spec atualizada para `status: validado` |
