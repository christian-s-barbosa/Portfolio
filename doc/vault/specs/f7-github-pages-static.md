---
tipo: spec
feature: f7-github-pages-static
status: validado
data: 2026-12-28
---

# Spec — Publicação Estática no GitHub Pages (Custo R$ 0,00 Absoluto)

## 1. Spec (O quê)

### Contexto e motivação
Durante a Fase 7, optou-se por eliminar **qualquer** custo financeiro (inclusive anuidade de domínio próprio e exigência de cartão de crédito em contas cloud) mantendo o portfólio 100% online em **`https://christian-s-barbosa.github.io/Portfolio/`** via **GitHub Pages**.

A versão full-stack (AWS Lambda + DynamoDB + R2 + painel `/admin`) foi integralmente preservada na branch `feat/fase-07-deploy-iac`.

### Requisitos funcionais da versão estática
1. **Site 100% estático (Astro SSG):**
   - `output: 'static'` com `site: 'https://christian-s-barbosa.github.io'` e `base: '/Portfolio'` (configuráveis via `SITE_URL` e `SITE_BASE` para eventual domínio próprio futuro).
   - Zero servidor Node.js, zero banco de dados, zero React runtime em produção, zero trackers/cookies.
2. **Gestão de projetos por arquivos Markdown (`src/data/projects/*.md`):**
   - Cada projeto vive em um arquivo `.md` com frontmatter simples (`title`, `slug`, `summary`, `areas`, `tags`, `projectDate`, `featured`, `status`, `publishedAt`, `updatedAt`, `repoUrl`, `demoUrl`, `coverImage`, `coverAlt`) e 3 seções (`## Contexto e Problema`, `## Solução Adotada`, `## Resultados e Métricas`).
   - Apenas projetos com `status: published` são gerados em `/projetos/[slug]`, listados na Home/Catálogo e incluídos no `sitemap.xml` (projetos `draft` permanecem privados).
   - Inclui 3 estudos de caso iniciais de exemplo (Full-Stack, Ciência de Dados e RPA) com capas SVG locais em `public/images/projects/`.
3. **CV em PDF automático (`public/cv.pdf`):**
   - Se `public/cv.pdf` existir no momento do build, o botão **Baixar CV (PDF, tamanho)** aparece automaticamente na Hero e na seção Sobre apontando para `<base>/cv.pdf`. Se não existir, fica oculto (`RB-03`).
4. **Catálogo `/projetos` com filtro por área client-side:**
   - Filtra instantaneamente por `Todas`, `Full-Stack`, `Ciência de Dados` e `RPA`, sincronizando `?area=` na URL e mantendo acessibilidade (`aria-current="page"`, contador e estado vazio).
5. **Contato direto sem dependência externa:**
   - LinkedIn, GitHub e e-mail com botão **Copiar e-mail** + região `aria-live="polite"`. Sem formulário backend nem chaves externas.
6. **SEO, Acessibilidade e Segurança preservados:**
   - JSON-LD (`Person`, `CreativeWork`, `BreadcrumbList`), `sitemap.xml`, `robots.txt`, página `404.html` estática, Dark/Light sem FOUC, fontes self-hosted, Shiki sem `style=""`, 0 violações WCAG 2.1 AA (`axe-core`) em 360px e 1440px.
7. **Deploy automático no GitHub Pages (`.github/workflows/pages.yml`):**
   - Publica automaticamente a cada push na `main` (e também via `workflow_dispatch`), usando `actions/configure-pages`, `actions/upload-pages-artifact` e `actions/deploy-pages`.

### Critérios de aceite
- `npm run build` gera `dist/` 100% estático com `index.html`, `projetos/index.html`, `projetos/<slug>/index.html`, `404.html`, `sitemap.xml`, `robots.txt` e assets sob `/Portfolio/_astro/*`.
- `npm run typecheck`, `npm run lint`, `npm run test`, `npm run security:scan` e `npm run test:e2e` passam com 0 erros e 0 violações WCAG 2.1 AA.
- Todos os links internos, imagens e assets respeitam `base` (`/Portfolio/`) sem 404.
- `README.md` explica de forma simples como editar textos, projetos `.md` e `public/cv.pdf`.

---

## 2. Plano (O como)
1. Atualizar `astro.config.mjs` para `output: 'static'` com `site`/`base` e criar helper `withBase()` em `src/presentation/http/urlHelper.ts`.
2. Criar `src/infrastructure/content/fileProjectLoader.ts` e `src/infrastructure/content/fileCvLoader.ts` (implementando `ProjectRepository` e `CvRepository` a partir do filesystem em build-time) + 3 projetos Markdown em `src/data/projects/` + capas SVG em `public/images/projects/`.
3. Remover código exclusivo de backend/admin/AWS nesta branch (preservado em `feat/fase-07-deploy-iac`) e simplificar `src/infrastructure/container.ts`, `ContactSection.astro`, `Footer.astro`, `Header.astro`, `PublicLayout.astro`, `Hero.astro`, `AboutSection.astro`, `ProjectCard.astro`, `CaseStudyView.astro`, `AreaFilter.astro`, `404.astro`, `projetos/index.astro`, `projetos/[slug].astro`, `sitemap.xml.ts` e `robots.txt.ts`.
4. Atualizar `.github/workflows/ci.yml`, criar `.github/workflows/pages.yml`, atualizar testes unitários e E2E (`astro preview` servindo `/Portfolio/`) e atualizar `README.md` e docs do vault.

---

## 3. Tarefas (Definition of Done)
- [x] **T1:** `astro.config.mjs` em `output: 'static'` + `urlHelper.ts` (`withBase`) + loader de projetos `.md` e CV `public/cv.pdf` com validação Zod.
- [x] **T2:** 3 projetos de exemplo em `src/data/projects/` + capas SVG em `public/images/projects/`.
- [x] **T3:** Páginas e componentes públicos adaptados com `withBase()`, filtro client-side em `/projetos` e contato direto.
- [x] **T4:** Remoção limpa de rotas/infra/testes exclusivos de backend/admin e ajuste de `package.json`, `eslint.config.mjs` e `tsconfig.json`.
- [x] **T5:** `.github/workflows/pages.yml` + `.github/workflows/ci.yml` + suíte Vitest e Playwright/axe-core passando 100%.
- [x] **T6:** Documentação (`README.md`, `07-deploy.md`, `estado-atual.md`) atualizada e validada.
