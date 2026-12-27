---
fase: 5
titulo: Desenvolvimento
data: 2026-12-25
formato: por-feature
status: validado
---

# Fase 5 — Desenvolvimento

> **Status:** validado
> **Fase:** 5 de 8
> **Formato do registro vivo:** `por-feature`
> **Contratos de entrada:** [[04-design-modulos]] · [[DESIGN]] · [[03-arquitetura]]

---

## Objetivo
Implementar o monolito modular do `Portfolio` estritamente a partir dos contratos da Fase 4 ([[04-design-modulos]] e [[DESIGN]]), executando uma feature pequena por vez no fluxo **spec-first** (`doc/vault/specs/<feature>.md` → branch curta `feat/*` → implementação → `verificar` + `revisor` → revisão → `status: validado`), com convenções explícitas e CI ativo desde a primeira entrega.

---

## Convenções de Código (Arquitetura, Segurança e UI/A11y/SEO)

### 1. Arquitetura e Tipagem
- **Monolito modular unidirecional** imposto por ESLint (`no-restricted-imports` em `eslint.config.mjs`):
  - `src/domain/*` → puro (zero I/O, zero SDK, zero camadas externas).
  - `src/application/*` → depende apenas de `domain/*` e `application/ports/*`.
  - `src/infrastructure/*` → adaptadores concretos; proibido importar `presentation/*`, `pages/*` ou `server/*`.
  - `src/presentation/*` → proibido importar `infrastructure/*` diretamente.
  - `src/pages/*` e `src/middleware.ts` → consomem infraestrutura exclusivamente via `src/infrastructure/container.ts`.
- **TypeScript estrito obrigatório:** `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `verbatimModuleSyntax: true`; proibido `any` injustificado ou desativar regras de fronteira.

### 2. Código Seguro (Security by Default)
- **Validação na borda:** toda entrada externa (HTTP body/query/params, `process.env`, JSON do SSM, uploads) validada via schemas Zod antes de atingir casos de uso.
- **Zero segredos hardcoded:** nenhum segredo, token, chave AWS/Resend/Turnstile ou credencial pode existir em código, testes ou `.env.example`. Em runtime, segredos vêm exclusivamente de `ssmSecretsProvider.ts` (1 `GetParameter` por cold start via singleton `Symbol.for`).
- **Comparação em tempo constante:** validação de segredos/hashes (`X-Origin-Verify`, senhas) usa `crypto.timingSafeEqual` sobre buffers de tamanho fixo (`SHA-256` 32 bytes ou `scrypt`).
- **Erros seguros:** respostas HTTP usam exclusivamente o catálogo fechado `AppErrorCode` (`errorMapper.ts`), nunca expondo stack traces, nomes de tabelas/buckets ou erros crus de SDK.
- **Logs estruturados sem PII/segredos:** todo log passa por `LoggerPort` (`src/infrastructure/logging/logger.ts`), que redige recursivamente cabeçalhos sensíveis (`Cookie`, `Authorization`, `X-Origin-Verify`), credenciais, segredos e PII (`name`, `email`, `message`, `rawIp`).
- **Prevenção de XSS e injeção:** proibido `eval`, `new Function`, `innerHTML`, `dangerouslySetInnerHTML` não sanitizado e `style=""` inline em componentes/Shiki; JSON-LD sempre serializado via `serializeJsonLd` (`<` → `\u003c`); CSP gerada deterministicamente via hashes pós-build (`dist/server/csp-hashes.json`) com modo *fail-closed* em `production`.

### 3. Front-end, Semântica, Acessibilidade e SEO
- **Tokens visuais exclusivos:** zero cores hexadecimais hardcoded em componentes; consumo exclusivo dos tokens simétricos Light/Dark definidos em `src/presentation/styles/tokens.css` (espelho de [[DESIGN]]).
- **Fontes e ícones:** `Inter Variable` e `JetBrains Mono Variable` self-hosted (`@fontsource-variable/*`, zero Google Fonts externo); ícones apenas SVG Phosphor (zero emojis como ícones de UI).
- **Acessibilidade (WCAG 2.1 AA):** landmarks HTML5, `lang="pt-BR"`, skip-link, hierarquia única de headings (`h1`–`h6`), `focus-visible` com `scroll-padding-top`, alvos `>= 44×44px`, `<dialog>` nativo para modais/lightbox e respeito global a `prefers-reduced-motion: reduce`.
- **SEO e Core Web Vitals:** metadados SSR canônicos (`PUBLIC_SITE_URL`), dimensões explícitas anti-CLS (`width`/`height`), `inlineStylesheets: 'never'` e zero JS/React desnecessário em rotas públicas sem formulário.

---

## CI — Qualidade Contínua na Fase 5

Workflow `.github/workflows/ci.yml` disparado automaticamente em todo `push` e `pull_request`:
1. **Build completo (`npm run build`):** `astro build` + `esbuild` (`dist/server/server.mjs`) + `generate-csp-hashes.ts` (`dist/server/csp-hashes.json`).
2. **Type-check (`npm run typecheck`):** `astro check && tsc --noEmit`.
3. **Lint e fronteiras (`npm run lint`):** ESLint + `eslint-plugin-astro` + `no-restricted-imports`.
4. **Testes unitários e integração + cobertura (`npm run test:coverage`):** Vitest com cobertura V8.
5. **Segurança e SAST (`npm run security:scan` + `npm audit --audit-level=high`):** varredura de segredos hardcoded, fontes externas indevidas, APIs perigosas (`eval`, `new Function`, `innerHTML`, `child_process`) e vulnerabilidades conhecidas de dependências.

*(Testes E2E Playwright / `axe-core` / Lighthouse entram na Fase 6; provisionamento OpenTofu e deploy em produção entram na Fase 7.)*

---

## Mapa de Features (`por-feature`)

| Feature | Título | RFs / RNFs rastreados | Módulos da Fase 4 cobertos | Spec | Branch | Status |
|---------|--------|-----------------------|----------------------------|------|--------|--------|
| **F5.1** | Fundação Astro SSR, Tokens Visuais, Borda HTTP e CI | `RF-09`, `RNF-01`, `RNF-03`, `RNF-04`, `RNF-05`, `RNF-06`, `RNF-09` | `astro.config.mjs`, `tokens/global/shiki.css`, `appError.ts`, `env.ts`, `ssmSecretsProvider.ts`, `logger.ts`, `container.ts`, `themeScript.ts`, `jsonLd.ts`, `errorMapper.ts`, `cspBuilder.ts`, `securityMiddleware.ts`, `middleware.ts`, `server.ts`, `generate-csp-hashes.ts`, CI | [[f5-1-fundacao-ssr]] | `feat/f5-1-fundacao-ssr` | `validado` |
| **F5.2** | Camada `domain/` pura + testes unitários | `RB-01`–`RB-12`, `EX-05`–`EX-08`, `PQ-10`, `PQ-11` | `domain/project/*`, `domain/cv/*`, `domain/contact/*`, `domain/auth/*`, `domain/upload/*`, `domain/backup/*`, `domain/content/*`, `domain/seo/*`, `domain/security/ipNormalizer.ts` | [[f5-2-camada-domain]] | `feat/f5-2-camada-domain` | `validado` |
| **F5.3** | Adaptadores `infrastructure/` + Casos de Uso + Middlewares HTTP | `RF-06`–`RF-14`, `RNF-05`, `RNF-06`, `EX-01`–`EX-10` | `application/ports/*`, `application/use-cases/*`, `infrastructure/dynamodb/*`, `r2MediaStorage.ts`, `resendEmailNotifier.ts`, `turnstileVerifier.ts`, `scryptPasswordHasher.ts`, `cryptoIdGenerator.ts`, `cloudfrontInvalidator.ts`, `cookies.ts`, `csrfGuard.ts`, `requestIp.ts`, `cacheHeaders.ts`, `middleware.ts` | [[f5-3-infra-usecases-http]] | `feat/f5-3-infra-usecases-http` | `validado` |
| **F5.4** | Rotas públicas SSR + `ContactFormIsland` + Lightbox + SEO | `RF-01`–`RF-09`, `RB-02`–`RB-07`, `RB-11`, `RB-12`, `RNF-01`–`RNF-04` | `presentation/layouts/PublicLayout.astro`, `presentation/components/public/*`, `ContactFormIsland.tsx`, `pages/index.astro`, `pages/projetos/*`, `pages/404.astro`, `pages/cv.ts`, `pages/sitemap.xml.ts`, `pages/robots.txt.ts`, `pages/api/contact.ts` | [[f5-4-rotas-publicas-seo]] | `feat/f5-4-rotas-publicas-seo` | `validado` |
| **F5.5** | Painel `/admin` (Auth, Projetos, Upload R2, CV, INBOX, Backup) | `RF-10`–`RF-14`, `RB-01`, `RB-07`–`RB-10`, `EX-01`–`EX-12` | `AdminLayout.astro`, `AdminLoginIsland.tsx`, `AdminRecoveryIsland.tsx`, `AdminAppIsland.tsx`, `presentation/components/admin/*`, `adminApiClient.ts`, `pages/admin/**` | [[f5-5-painel-admin]] | `feat/f5-5-painel-admin` | `validado` |

---

## Decisões e Desvios de Implementação (Rastreados à Fase 4)

| ID | Feature | Contrato da Fase 4 | Decisão / Desvio | Motivo | Impacto na Fase 4 |
|----|---------|--------------------|------------------|--------|-------------------|
| `D5-01` | `F5.1` | `scripts/generate-csp-hashes.ts` rodando com `NODE_ENV=test CSP_HASH_EXTRACTION_MODE=1` | O script recusa explicitamente `NODE_ENV === 'production'` (exit 1) e define `NODE_ENV='test'` + `CSP_HASH_EXTRACTION_MODE='1'` internamente antes do import dinâmico de `dist/server/entry.mjs` | Portabilidade Windows (`cmd.exe`/PowerShell) e Linux CI sem depender de `cross-env` ou sintaxe POSIX `VAR=val`, mantendo garantia fail-closed em `production` | Compatível sem alterar contrato de [[04-design-modulos]] |
| `D5-02` | `F5.1` | Empacotamento `src/server/server.ts` → `dist/server/server.mjs` | Uso de `esbuild --packages=external --external:./entry.mjs` + factory exportada `createServerApp()` separada do entrypoint `isMainModule` | Evita duplicar `@aws-sdk/client-ssm` dentro de `server.mjs` (menor ZIP na Lambda) e permite testes de integração isolados em Vitest sem depender de build prévio | Compatível sem alterar contrato de [[04-design-modulos]] |
| `D5-03` | `F5.1` | Dependências Astro + Zod + auditoria de segurança | Adoção das versões mais recentes sem vulnerabilidades (`astro@^7.5.3`, `@astrojs/node@^11.2.2`, `@astrojs/react@^7.1.11`, `zod@^4.6.7`, `esbuild@^0.28.2`) + `overrides` (`domutils@^4.1.2`, `css-what@^8.1.0`) | Zera 100% das vulnerabilidades no `npm audit` (0 low/moderate/high/critical), eliminando CVEs de XSS/DoS de versões anteriores do Astro/Zod/esbuild/domutils | Compatível com [[03-arquitetura]] e [[04-design-modulos]] |
| `D5-04` | `F5.1` | Pipeline HTTP em `src/middleware.ts` | Extração da lógica pura de cabeçalhos/erros/CSP para `src/presentation/http/securityMiddleware.ts` com dependências injetadas; `src/middleware.ts` atua como adaptador fino de `astro:middleware` | Mantém fronteiras de camada (`presentation/` não importa `infrastructure/`) e habilita cobertura unitária de 100% do pipeline de segurança no Vitest sem mockar módulo virtual `astro:middleware` | Refinamento interno compatível com [[04-design-modulos]] |
| `D5-05` | `F5.1` | Consumo de infraestrutura em `src/server/server.ts` | `server.ts` importa diretamente `env`, `getSharedSecretsProvider` (singleton `Symbol.for`) e `createLogger` em vez do `container.ts` completo | Mantém `dist/server/server.mjs` mínimo (~20 KB) sem puxar repositórios DynamoDB/R2/Resend no bootstrap da borda HTTP, preservando estritamente 1 chamada SSM compartilhada com `entry.mjs` | Compatível com [[04-design-modulos]] |
| `D5-06` | `F5.1` | Vite + Tailwind v4 em `astro.config.mjs` e `global.css` | Definido `vite.build.assetsInlineLimit: 0`, `@import 'tailwindcss' source('../..')` e `@theme` em `tokens.css` (sem referências cíclicas) + check pós-build contra `data:font/` | Impede inlining de `.woff2` como `data:font/woff2;base64,...` (que violaria `font-src 'self'`) e evita que Tailwind v4 escaneie `doc/` e `.opencode/` gerando seletores lixo | Reforça conformidade com [[DESIGN]] e [[04-design-modulos]] |
| `D5-07` | `F5.2` | Realce de código Shiki + sanitização HTML em `domain/content/markdown.ts` | Adoção dos pacotes modulares `@shikijs/core` + `@shikijs/engine-javascript` + `@shikijs/langs` (10 gramáticas explícitas) + `marked` + `sanitize-html` com mapeamento de cores sentinela para `.tok-*` | Zero WASM Oniguruma e zero JSDOM (mantém ZIP leve na Lambda e `0` vulnerabilidades no `npm audit`), emitindo exclusivamente classes `.tok-*` sem `style=""` e bloqueando XSS/bypass C0 | 100% aderente a [[04-design-modulos]] e [[DESIGN]] |

---

## Definição de pronto (Fase 5)
- [x] Todas as features (`F5.1`–`F5.5`) com spec `status: validado`, implementadas em branches curtas e aprovadas pelos gates `verificar` + `revisor`
- [x] CI verde em todos os commits/PRs (build + typecheck + lint + testes + cobertura + audit + security scan)
- [x] Todos os desvios em relação à Fase 4 documentados e rastreados nesta página
- [x] Nenhuma pendência bloqueante para a Fase 6 (Testes de Qualidade)

## Navegação
← Anterior: [[04-design-modulos]] · → Próxima: [[06-testes-qualidade]]
