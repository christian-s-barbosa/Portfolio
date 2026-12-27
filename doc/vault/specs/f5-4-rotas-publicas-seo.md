---
tipo: spec
feature: f5-4-rotas-publicas-seo
fase: 5
data: 2026-12-27
status: validado
---

# Spec — F5.4: Rotas Públicas SSR, `ContactFormIsland`, Lightbox e SEO

> **Status:** `validado` · **Fase:** 5 (Desenvolvimento) · **Branch:** `feat/f5-4-rotas-publicas-seo`
> **Referências:** [[04-design-modulos]], [[DESIGN]], [[03-arquitetura]], [[02-especificacao]], [[01-requisitos]]

---

## 1. Spec (O Quê)

### Objetivo
Implementar integralmente a superfície pública do `Portfolio` em Astro SSR seguindo [[DESIGN]] e [[04-design-modulos]]: layout público com SEO completo e JSON-LD seguro, componentes públicos reutilizáveis (incluindo `CaseStudyView.astro` pronto para o preview do `/admin`), Lightbox acessível em `<dialog>` nativo (0 KB React), ilha `ContactFormIsland.tsx` com Cloudflare Turnstile sincronizado ao tema e aviso LGPD, páginas `/`, `/projetos`, `/projetos/:slug`, `/404` e endpoints `/cv`, `/sitemap.xml`, `/robots.txt` e `POST /api/contact`.

### Escopo
1. **Layout e Estilos (`src/presentation/layouts/PublicLayout.astro`, `src/presentation/styles/global.css`):**
   - Metadados completos `SeoMetadata`: `<title>`, `meta description`, `canonical`, `robots` (`noindex, nofollow` condicional), Open Graph (`og:*`), Twitter Cards, `THEME_INIT_SCRIPT` anti-FOUC e blocos JSON-LD serializados via `serializeJsonLd`.
   - Landmarks HTML5 (`header`, `nav`, `main#conteudo-principal`, `footer`), skip-link e tipografia `.prose-tech` completa para Markdown GFM + estilização de `<dialog>`/`::backdrop`.
2. **Componentes Compartilhados e Públicos (`src/presentation/components/`):**
   - `shared/Icon.astro`: biblioteca enxuta de ícones SVG estilo Phosphor (`regular`, `aria-hidden="true"` quando decorativo; zero emojis como ícone de UI).
   - `public/Header.astro` + `public/Footer.astro`: cabeçalho sticky (`4rem`), alternador de tema (`portfolio:theme` em `localStorage`, `aria-pressed`, `44×44px`, evento `portfolio:theme-change`), menu mobile hambúrguer **somente na Home** e ação direta limpa nas demais rotas públicas.
   - `public/Hero.astro`, `public/AboutSection.astro`, `public/SkillsSection.astro`: conteúdo de `STATIC_PROFILE_CONTENT`, background técnico Opção 1 (`tech-hero-surface`) + faixas alternadas (`section-alt`), botão condicional **Baixar CV** oculto quando `cv === null` (`RB-03`).
   - `public/ProjectCard.astro`, `public/AreaFilter.astro`, `public/EmptyState.astro`: capa `16:9` com `width`/`height` explícitos (`CLS <= 0,1`), badges neutros uniformes, hierarquia de headings configurável (`h2`/`h3`), filtro `?area=` com `aria-current="page"` e estados vazios com ação de recuperação.
   - `public/CaseStudyView.astro` + `public/GalleryLightbox.astro`: estudo de caso completo (reutilizável no `/admin/projetos/:id/preview`), links opcionais NDA (`repoUrl`/`demoUrl`), HTML sanitizado `.prose-tech` + Shiki `.tok-*`, e lightbox em `<dialog>` nativo (`showModal()`, `Escape`, clique no backdrop, `ArrowLeft`/`ArrowRight`, devolução de foco, 0 KB React).
   - `public/ContactSection.astro` + `islands/ContactFormIsland.tsx`: canais diretos (LinkedIn, GitHub, E-mail + copiar e-mail com `aria-live="polite"`, sem WhatsApp), formulário acessível com validação inline (`aria-invalid`, `aria-describedby`, `role="alert"`/`role="status"`), honeypot invisível, widget Cloudflare Turnstile sincronizado ao tema ativo, aviso LGPD explícito e anti-duplo-clique (`aria-busy`).
3. **Rotas Públicas SSR e Endpoints (`src/pages/`):**
   - `index.astro` (`GET /`): `GetHomeDataUseCase`, `Cache-Control` público SSR, `canonical` `/`, JSON-LD `Person`, única ilha pública `ContactFormIsland client:visible`.
   - `projetos/index.astro` (`GET /projetos`): `ListPublishedProjectsUseCase`, `Cache-Control` público SSR, `canonical` fixo `/projetos` mesmo com `?area=`, zero ilhas React.
   - `projetos/[slug].astro` (`GET /projetos/:slug`): `GetPublishedProjectBySlugUseCase`, `200` com `CreativeWork` + `BreadcrumbList` JSON-LD e `og:image`, ou `404` real amigável com `noindex`/`no-store`, zero ilhas React.
   - `404.astro`: página 404 amigável (`noindex`, `no-store`, zero ilhas React).
   - `cv.ts` (`GET /cv`): `ResolveCvDownloadUseCase` → `302` (`Location`, `no-store`, `noindex`) ou `404`.
   - `sitemap.xml.ts` (`GET /sitemap.xml`): `GetSitemapEntriesUseCase` → XML válido escapado + `Cache-Control` público SSR.
   - `robots.txt.ts` (`GET /robots.txt`): libera `/`, bloqueia `/admin`, `/admin/`, `/api/`, declara `Sitemap: <PUBLIC_SITE_URL>/sitemap.xml`.
   - `api/contact.ts` (`POST /api/contact`): parse JSON seguro (`400` em JSON inválido), `requireClientIp`, `SubmitContactMessageUseCase`, retorna `201 Created` com `no-store`/`noindex`.

### Fora de Escopo (F5.4)
- Painel `/admin` completo (`AdminAppIsland`, views, `/admin/api/**`, `/admin/projetos/:id/preview`) — escopo de `F5.5`.

### Critérios de Aceite Verificáveis
- **CA-01 (Tokens, Zero Emojis, Zero `style=""` em `publicStatic`):** Nenhum componente usa cor hexadecimal hardcoded ou emoji como ícone de UI; `/projetos` e `/projetos/stub-slug` emitem **zero** ilhas React, **zero** `<style>` inline e **zero** atributos `style=""` no HTML SSR (validado por `generate-csp-hashes.ts`).
- **CA-02 (Rotas SSR Públicas & Regras `RB-02`–`RB-07`, `RB-11`, `RB-12`):**
  - `/` renderiza Hero, Sobre/Trajetória, 3 colunas de Habilidades, Projetos em Destaque (ou estado vazio), Contato com canais diretos (sem WhatsApp) e `ContactFormIsland`, ocultando botão de CV quando `cv === null`.
  - `/projetos` filtra por `?area=` (`fullstack`/`dados`/`rpa`; valor inválido cai para `'all'`), exibe `aria-current="page"` no filtro ativo e mantém `canonical` fixo em `<PUBLIC_SITE_URL>/projetos`.
  - `/projetos/:slug` renderiza `CaseStudyView` com Markdown sanitizado + Shiki `.tok-*`, oculta links NDA ausentes, inclui `GalleryLightbox` nativo quando há galeria e retorna `404` real com `noindex` para slug inexistente ou rascunho.
- **CA-03 (Endpoints Públicos & SEO):**
  - `GET /cv` retorna `302` com `Location` para R2 quando existe CV e `404` quando ausente (`Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`).
  - `GET /sitemap.xml` retorna XML bem-formado (`application/xml`) contendo `/`, `/projetos` e projetos publicados, escapando caracteres XML especiais.
  - `GET /robots.txt` declara `Disallow: /admin`, `Disallow: /api/` e `Sitemap: <PUBLIC_SITE_URL>/sitemap.xml`.
  - `POST /api/contact` valida JSON (`400` se malformado), aplica `requireClientIp` (`400` fail-closed em `production`), executa `SubmitContactMessageUseCase` e retorna `201` JSON (`no-store`/`noindex`).
- **CA-04 (ContactFormIsland Acessível e Resiliente):**
  - Campos com `<label>`, `aria-invalid`, `aria-describedby`, aviso LGPD explícito, honeypot oculto, anti-duplo-clique (`aria-busy`), Turnstile sincronizado ao tema (`light`/`dark`), e preservação do texto digitado em erros `422`/`429`/`5xx`.
- **CA-05 (Qualidade & Gates):** `npm.cmd run build` (incluindo `generate-csp-hashes.ts`), `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test:coverage`, `npm.cmd run security:scan`, `npm.cmd audit --audit-level=high` e `revisor` leve (**1× `flash` + 1× Claude nível baixo**, fallback **`Gemini Helium (Low)`**) passam integralmente.

---

## 2. Plano (O Como)

### Tarefas e Definition of Done (DoD)

| ID | Tarefa | Definition of Done (DoD) |
|----|--------|--------------------------|
| **T1** | Evoluir `PublicLayout.astro`, `global.css` e criar `Icon.astro`, `Header.astro`, `Footer.astro` e helpers de formatação (`presentation/http/publicFormatters.ts`) | Layout SEO/OG/JSON-LD completo, tema Light/Dark com `portfolio:theme-change`, skip-link, zero emojis, zero hex hardcoded |
| **T2** | Implementar componentes públicos (`Hero`, `AboutSection`, `SkillsSection`, `ProjectCard`, `AreaFilter`, `EmptyState`, `CaseStudyView`, `GalleryLightbox`, `ContactSection`) | Todos os componentes seguem `DESIGN.md` e `04-design-modulos.md`, com zero `style=""` inline e lightbox `<dialog>` 0 KB React |
| **T3** | Implementar `ContactFormIsland.tsx` completo | Validação acessível, honeypot, Turnstile sincronizado ao tema, LGPD, `POST /api/contact` e tratamento completo de estados |
| **T4** | Implementar rotas SSR (`index.astro`, `projetos/index.astro`, `projetos/[slug].astro`, `404.astro`) e endpoints (`cv.ts`, `sitemap.xml.ts`, `robots.txt.ts`, `api/contact.ts`) | Todas conectadas exclusivamente via `container.ts`, cabeçalhos de cache/SEO corretos e `generate-csp-hashes.ts` verde |
| **T5** | Escrever testes unitários e de integração cobrindo endpoints públicos, formatadores e renderização SSR das rotas | Cobertura de `/`, `/projetos`, `/projetos/:slug`, `404`, `/cv`, `/sitemap.xml`, `/robots.txt` e `POST /api/contact` |
| **T6** | Rodar gates `verificar` e `revisor` leve e validar a spec | Todos os gates com PASS e spec atualizada para `status: validado` |
