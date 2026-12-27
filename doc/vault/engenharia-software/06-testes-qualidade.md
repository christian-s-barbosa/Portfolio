---
fase: 6
titulo: Testes de Qualidade
data: 2026-12-27
status: validado
---

# Fase 6 — Testes de Qualidade

> **Status:** validado
> **Fase:** 6 de 8
> **Contratos de entrada:** [[05-desenvolvimento]] · [[04-design-modulos]] · [[DESIGN]] · [[02-especificacao]]

---

## Objetivo
Estabelecer e executar a estratégia completa de qualidade, testes automatizados (unitários, integração, E2E em navegador real, acessibilidade WCAG 2.1 AA, CSP em runtime, SEO e segurança/SAST) e integrar o gate completo ao CI (`.github/workflows/ci.yml`), transformando qualidade verificável em critério objetivo de "pronto" antes do deploy na Fase 7.

---

## Pirâmide e Estratégia de Testes

| Camada | Ferramenta | Escopo | Comando | Resultado |
|--------|------------|--------|---------|-----------|
| **Build & CSP Determinístico** | Astro + esbuild + `generate-csp-hashes.ts` | Build SSR, bundle `server.mjs` (`25,9 KB`), allowlist de scripts/estilos inline, 0 `data:font/` e 0 Google Fonts | `npm run build` | **PASS** (`publicHome: 3s/1c`, `publicStatic: 1s/0c`, `admin: 3s/1c`) |
| **Tipagem Estrita** | `astro check` + `tsc --noEmit` | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax` | `npm run typecheck` | **PASS** (`171` arquivos, `0` erros, `0` warnings, `0` hints) |
| **Lint & Fronteiras de Camada** | ESLint + `eslint-plugin-astro` + `no-restricted-imports` | Dependência unidirecional entre `domain/`, `application/`, `infrastructure/`, `presentation/` e `pages/` | `npm run lint` | **PASS** (`0` erros, `0` warnings) |
| **Unitários + Integração HTTP** | Vitest + cobertura V8 (`@vitest/coverage-v8`) | Regras puras `domain/`, casos de uso `application/`, adaptadores `infrastructure/`, borda `server.ts`, middlewares HTTP, rotas SSR públicas e `/admin/api/**` | `npm run test:coverage` | **PASS** (`26/26` arquivos, `112/112` testes, `72,87%` statements) |
| **E2E, WCAG 2.1 AA, CSP Runtime & SEO** | Playwright (Chromium) + `@axe-core/playwright` | Fluxos públicos e `/admin` reais contra `dist/server/server.mjs` com CSP real (`csp-hashes.json`), matriz `Light/Dark × 360px/1440px`, `EX-02`, `EX-12`, Lightbox `<dialog>`, preview de rascunho | `npm run test:e2e` | **PASS** (`10/10` testes em ~50s, `0` violações WCAG 2.1 AA, `0` violações CSP, `0` overflow horizontal) |
| **Segurança / SAST & Dependências** | `scripts/security-scan.ts` + `npm audit` | Detecção de segredos hardcoded, `eval`/APIs inseguras, `dangerouslySetInnerHTML`/`.innerHTML`, fontes externas e CVEs high/critical | `npm run security:scan` + `npm audit --audit-level=high` | **PASS** (`183` arquivos, `0` violações; `0` vulnerabilidades) |

---

## Harness E2E Isolado (`E2E_IN_MEMORY_MODE=1`)

Para executar testes reais no navegador Chromium **com enforcement real de `Content-Security-Policy`** (carregada de `dist/server/csp-hashes.json`) sem depender de credenciais AWS/Cloudflare ou rede externa:
- `src/infrastructure/testing/inMemoryE2ePorts.ts` + `isE2eInMemoryMode()` em `src/infrastructure/container.ts`: estritamente restrito a `NODE_ENV === 'test' && E2E_IN_MEMORY_MODE === '1'` (explicitamente recusado em `production` e `development`, coberto por teste unitário em `tests/integration/cspHashes.test.ts`).
- `tests/e2e/globalSetup.ts` inicia o binário real `dist/server/server.mjs`, aguarda `/healthz` (`200 OK`) e encerra o processo no teardown com `child.kill()` (portável em Windows e Linux CI).
- `tests/e2e/helpers.ts` registra listener `securitypolicyviolation` em 100% das páginas e intercepta `https://challenges.cloudflare.com/turnstile/**` em modo determinístico offline.

---

## Defeitos Reais Detectados e Corrigidos na Fase 6

A execução em navegador real da Fase 6 capturou **2 defeitos reais de produção** que testes unitários isolados não haviam exposto:

| ID | Origem da detecção | Defeito real encontrado | Correção aplicada | Verificação |
|----|--------------------|-------------------------|-------------------|-------------|
| **Q6-01** | `@axe-core/playwright` em `/projetos/orquestrador-rpa-vagas` (`360px`) | Violação **WCAG 2.1 AA (SC 2.1.1 — `scrollable-region-focusable`, impacto `serious`)**: blocos `<pre class="shiki">` com rolagem horizontal em mobile não eram focáveis por teclado | Emissão de `<pre class="shiki" tabindex="0">` e allowlist sanitizada em `src/domain/content/markdown.ts` (forçando `tabindex="0"` apenas em `pre.shiki`, rejeitando valores arbitrários) | `axe-core` zerado (`0` violações) em `360px` e `1440px` Light/Dark |
| **Q6-02** | Listener `securitypolicyviolation` no Chromium em `/` (`ContactFormIsland`) | Violação real de **CSP (`script-src blocked=eval`)**: importar Zod v4 no bundle client-side do `ContactFormIsland.tsx` acionava compilação JIT dinâmica no submit | Pré-validação client-side reescrita em TypeScript puro no `ContactFormIsland.tsx` (mantendo `contactInputSchema` Zod autoritativo no servidor), eliminando a violação de CSP e reduzindo o bundle JS público da Home | `0` violações de CSP em runtime em 100% das rotas e interações |

---

## Pipeline CI Atualizado (`.github/workflows/ci.yml`)

O workflow CI em todo `push` e `pull_request` executa integralmente os 7 gates:
1. `npm run build` (`astro build` + `esbuild` + `generate-csp-hashes.ts`)
2. `npm run typecheck` (`astro check && tsc --noEmit`)
3. `npm run lint` (ESLint + fronteiras de camadas)
4. `npm run test:coverage` (Vitest unitários + integração + cobertura V8)
5. `npx playwright install --with-deps chromium` + `npm run test:e2e` (E2E + `axe-core` WCAG 2.1 AA + CSP runtime + responsividade `360px`/`1440px`)
6. `npm run security:scan` (SAST + segredos)
7. `npm audit --audit-level=high` (0 vulnerabilidades)

---

## Definição de pronto (Fase 6)
- [x] Estratégia de testes documentada e automatizada (unitários, integração, E2E navegador, a11y, CSP, SEO e segurança)
- [x] `0` violações WCAG 2.1 AA (`axe-core`) em todas as rotas públicas e `/admin` em Light e Dark (`360px` e `1440px`)
- [x] `0` violações de CSP em runtime (`securitypolicyviolation`) em todas as rotas e interações
- [x] `0` vulnerabilidades high/critical (`npm audit`) e `0` achados no `security:scan`
- [x] Todos os gates integrados ao `.github/workflows/ci.yml`
- [x] Aprovado pelo gate semântico `revisor` (2 revisores independentes)

## Navegação
← Anterior: [[05-desenvolvimento]] · → Próxima: [[07-deploy]]
