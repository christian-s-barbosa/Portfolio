---
tipo: design
titulo: Sistema Visual — Portfolio
data: 2026-12-25
status: validado
---

# Sistema Visual — Portfolio (`DESIGN.md`)

> Fonte única de verdade visual para a implementação da Fase 5 (páginas públicas
> e painel `/admin`). Resolve [[00-perguntas-em-aberto#^pq-06|PQ-06]] e atende
> integralmente `RF-01`–`RF-14`, `RNF-01`, `RNF-03` (WCAG 2.1 AA) e `RNF-04`
> (responsivo `360px` a `>= 1440px`, Dark + Light).
>
> **Origem das decisões:** [[01-requisitos]], [[02-especificacao]],
> [[03-arquitetura]], [[04-insumo-design#Fechamento das preferências visuais (PQ-06)]],
> [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]]
> e consultas à skill `ui-ux-pro-max` (estilo *Minimalism & Swiss Style*,
> paleta *Portfolio/Personal* adaptada para Dark + Light, tipografia *Inter* +
> *JetBrains Mono*, ícones *Phosphor*, diretrizes *Astro* + *Tailwind*).
>
> *Nota de formato:* por adotar dois temas simétricos completos (Light + Dark +
> tokens Shiki), os tokens estão estruturados nas tabelas CSS da Seção 2 em vez
> de um bloco YAML de tema único.

---

## 1. Direção Estética e Princípios

- **Conceito:** **Minimalista Técnico (Dark + Light)** — inspirado em Linear e Vercel: precisão tipográfica, superfícies neutras em zinco/grafite, bordas sutis de `1px`, cantos moderados (`6–8px`), foco absoluto na clareza dos projetos, métricas e código.
- **Equilíbrio entre públicos:** sóbrio e escaneável para recrutadores/empresas, confiável para potenciais clientes e tecnicamente preciso para a comunidade dev.
- **Tema inicial e alternância (`RF-09`, `RB-12`):**
  - 1ª visita sem escolha salva: acompanha `window.matchMedia('(prefers-color-scheme: dark)')`.
  - Escolha manual persistida em `localStorage` sob a chave `portfolio:theme` (`"light" | "dark"`), aplicada sincronamente no atributo `data-theme="dark"` (ou `"light"`) no elemento `<html>` antes da primeira pintura (zero *FOUC*).
- **O que evitar (anti-patterns):**
  - Emojis como ícones de UI (usar sempre SVG Phosphor).
  - Gradientes chamativos, glassmorphism pesado ou sombras difusas exageradas.
  - "Arco-íris" de cores por categoria — badges de áreas e tags permanecem neutros e uniformes para destacar o conteúdo e as imagens de capa.
  - Remoção de `outline`/anel de foco ou dependência exclusiva de cor para comunicar estado (erros, mensagens não lidas, status).
  - Cores hexadecimais hardcoded em componentes (consumir exclusivamente tokens semânticos CSS, garantindo conjunto simétrico de variáveis em Light e Dark).

---

## 2. Tokens de Cor e Prova de Contraste WCAG 2.1 AA

Todos os tokens possuem **nomes estritamente simétricos** em `:root` (Light) e `html[data-theme="dark"]` (Dark), mapeados para utilitários do Tailwind CSS sem valores crus nos componentes.

### 2.1 Paleta Light (`:root` / `html[data-theme="light"]`)

| Token CSS | Hex | Papel | Referência / Uso |
|-----------|-----|-------|------------------|
| `--color-bg` | `#FAFAFA` | Fundo principal da página | `body`, viewport |
| `--color-bg-alt` | `#F4F4F5` | Faixa alternada sutil entre seções da Home | Seções alternadas (`Sobre`, `Projetos`) |
| `--color-grid-line` | `rgb(113 113 122 / 0.12)` | Linhas do grid técnico `48x48px` com `radial-mask` na Hero/topo | Camada decorativa `::before` (zero impacto em contraste) |
| `--color-hero-glow` | `rgb(37 99 235 / 0.08)` | Halo radial azul técnico discreto vindo do topo | Camada decorativa `::after` na Hero/Catálogo/Estudo de Caso/Login |
| `--color-surface` | `#FFFFFF` | Superfície elevada / cards / inputs / modais | Cards de projeto, campos de formulário, cabeçalho |
| `--color-surface-subtle` | `#F4F4F5` | Superfície secundária / badges / filtros inativos | Chips de área/tag, barra de filtros inativa |
| `--color-fg` | `#09090B` | Texto primário e títulos | `h1`–`h4`, corpo principal |
| `--color-fg-secondary` | `#3F3F46` | Texto de apoio / corpo secundário | Resumos, parágrafos longos |
| `--color-fg-muted` | `#52525B` | Metadados, legendas, rótulos discretos | Datas, breadcrumbs, labels mono, placeholders |
| `--color-border` | `#E4E4E7` | Borda estrutural sutil (`1px`) | Divisórias de seção, contorno de cards/badges |
| `--color-border-strong` | `#71717A` | Borda interativa de alto contraste (`>= 3:1`) | Contorno de `input`/`textarea`/`select`, checkboxes, hover de card |
| `--color-accent` | `#2563EB` | Fundo de botão primário e filtro ativo | CTA principal, botão ativo |
| `--color-accent-hover` | `#1D4ED8` | Estado hover/active do botão primário | Hover de botão primário |
| `--color-accent-text` | `#2563EB` | Texto/link em cor de destaque | Links inline e ações textuais |
| `--color-accent-text-hover` | `#1D4ED8` | Hover de texto/link em cor de destaque | Hover de links inline |
| `--color-on-accent` | `#FFFFFF` | Texto sobre `--color-accent` e `--color-accent-hover` | Rótulo do botão primário |
| `--color-ring` | `#2563EB` | Anel de foco teclado (`focus-visible`) | `2px solid`, `outline-offset: 2px` |
| `--color-success` | `#15803D` | Texto/ícone de sucesso | Confirmação de envio, status "Publicado" |
| `--color-success-bg` | `#F0FDF4` | Fundo de alerta/badge de sucesso | Banner de sucesso, badge publicado |
| `--color-warning` | `#A16207` | Texto/ícone de alerta | Falha de notificação por e-mail, aviso LGPD/rascunho |
| `--color-warning-bg` | `#FEFCE8` | Fundo de alerta/badge de atenção | Banner de aviso no `/admin` |
| `--color-danger` | `#B91C1C` | Texto/ícone de erro | Mensagens de erro de campo e alertas |
| `--color-danger-solid` | `#B91C1C` | Fundo de botão destrutivo | Botão "Excluir" |
| `--color-danger-hover` | `#991B1B` | Hover de botão destrutivo | Hover de "Excluir" |
| `--color-danger-bg` | `#FEF2F2` | Fundo de alerta de erro | Resumo de erros, falha de rede |
| `--color-on-danger` | `#FFFFFF` | Texto sobre `--color-danger-solid` e `--color-danger-hover` | Rótulo de "Excluir" |

### 2.2 Paleta Dark (`html[data-theme="dark"]`)

| Token CSS | Hex | Papel | Referência / Uso |
|-----------|-----|-------|------------------|
| `--color-bg` | `#09090B` | Fundo principal da página | `body`, viewport |
| `--color-bg-alt` | `#0D0D10` | Faixa alternada sutil entre seções da Home | Seções alternadas (`Sobre`, `Projetos`) |
| `--color-grid-line` | `rgb(161 161 170 / 0.10)` | Linhas do grid técnico `48x48px` com `radial-mask` na Hero/topo | Camada decorativa `::before` (zero impacto em contraste) |
| `--color-hero-glow` | `rgb(37 99 235 / 0.16)` | Halo radial azul técnico discreto vindo do topo | Camada decorativa `::after` na Hero/Catálogo/Estudo de Caso/Login |
| `--color-surface` | `#111113` | Superfície elevada / cards / inputs / modais | Cards de projeto, campos de formulário, cabeçalho |
| `--color-surface-subtle` | `#18181B` | Superfície secundária / badges / filtros inativos | Chips de área/tag, barra de filtros inativa |
| `--color-fg` | `#FAFAFA` | Texto primário e títulos | `h1`–`h4`, corpo principal |
| `--color-fg-secondary` | `#D4D4D8` | Texto de apoio / corpo secundário | Resumos, parágrafos longos |
| `--color-fg-muted` | `#A1A1AA` | Metadados, legendas, rótulos discretos | Datas, breadcrumbs, labels mono |
| `--color-border` | `#27272A` | Borda estrutural sutil (`1px`) | Divisórias de seção, contorno de cards/badges |
| `--color-border-strong` | `#71717A` | Borda interativa de alto contraste (`>= 3:1`) | Contorno de `input`/`textarea`/`select`, checkboxes, hover de card |
| `--color-accent` | `#2563EB` | Fundo de botão primário e filtro ativo | CTA principal, botão ativo |
| `--color-accent-hover` | `#336BF0` | Estado hover/active do botão primário (clareia no Dark preservando >= 3:1 vs surface e >= 4.5:1 texto) | Hover de botão primário |
| `--color-accent-text` | `#60A5FA` | Texto/link em cor de destaque sobre fundo escuro | Links inline e ações textuais |
| `--color-accent-text-hover` | `#93C5FD` | Hover de texto/link em cor de destaque | Hover de links inline |
| `--color-on-accent` | `#FFFFFF` | Texto sobre `--color-accent` e `--color-accent-hover` | Rótulo do botão primário |
| `--color-ring` | `#60A5FA` | Anel de foco teclado (`focus-visible`) | `2px solid`, `outline-offset: 2px` |
| `--color-success` | `#4ADE80` | Texto/ícone de sucesso | Confirmação de envio, status "Publicado" |
| `--color-success-bg` | `#052E16` | Fundo de alerta/badge de sucesso | Banner de sucesso, badge publicado |
| `--color-warning` | `#FACC15` | Texto/ícone de alerta | Falha de notificação por e-mail, aviso LGPD/rascunho |
| `--color-warning-bg` | `#422006` | Fundo de alerta/badge de atenção | Banner de aviso no `/admin` |
| `--color-danger` | `#F87171` | Texto/ícone de erro | Mensagens de erro de campo e alertas |
| `--color-danger-solid` | `#DC2626` | Fundo de botão destrutivo | Botão "Excluir" |
| `--color-danger-hover` | `#CC1F1F` | Hover de botão destrutivo (preserva >= 3:1 vs `--color-surface` e >= 4.5:1 texto) | Hover de "Excluir" |
| `--color-danger-bg` | `#450A0A` | Fundo de alerta de erro | Resumo de erros, falha de rede |
| `--color-on-danger` | `#FFFFFF` | Texto sobre `--color-danger-solid` e `--color-danger-hover` | Rótulo de "Excluir" |

### 2.3 Tokens de Syntax Highlighting (Shiki via classes CSS, zero estilos inline)

O realce de código renderizado no servidor mapeia escopos do `shiki/core` para classes CSS (`.shiki`, `.tok-kw`, `.tok-str`, `.tok-num`, `.tok-cmt`, `.tok-fn`) sem emitir atributos `style="..."`, preservando a CSP estrita:

| Token CSS | Light | Dark | Contraste Light (vs `#F4F4F5`) | Contraste Dark (vs `#111113`) |
|-----------|-------|------|-------------------------------|------------------------------|
| `--code-bg` | `#F4F4F5` | `#111113` | — | — |
| `--code-fg` | `#18181B` | `#F4F4F5` | `16.12:1` (PASS) | `17.16:1` (PASS) |
| `--code-kw` (palavras-chave) | `#1D4ED8` | `#60A5FA` | `6.10:1` (PASS) | `7.42:1` (PASS) |
| `--code-str` (strings) | `#15803D` | `#4ADE80` | `4.56:1` (PASS) | `10.82:1` (PASS) |
| `--code-num` (números/constantes) | `#B45309` | `#FBBF24` | `4.57:1` (PASS) | `11.30:1` (PASS) |
| `--code-cmt` (comentários) | `#52525B` | `#A1A1AA` | `7.03:1` (PASS) | `7.36:1` (PASS) |
| `--code-fn` (funções/tipos) | `#6D28D9` | `#C084FC` | `6.46:1` (PASS) | `7.14:1` (PASS) |

### 2.4 Matriz de Verificação WCAG 2.1 AA (Light e Dark)

Todos os contrastes abaixo foram calculados pela fórmula de luminância relativa W3C WCAG 2.1 (incluindo estados de hover sobre `--color-surface` e `--color-bg` para conformidade com SC 1.4.3 e SC 1.4.11):

| Par semântico | Critério WCAG AA | Light | Dark | Resultado |
|---------------|------------------|-------|------|-----------|
| `--color-fg` sobre `--color-bg` | `>= 4,5:1` | `19.06:1` | `19.06:1` | PASS |
| `--color-fg` sobre `--color-surface` | `>= 4,5:1` | `19.90:1` | `18.07:1` | PASS |
| `--color-fg-secondary` sobre `--color-bg` | `>= 4,5:1` | `10.01:1` | `13.46:1` | PASS |
| `--color-fg-muted` sobre `--color-bg` | `>= 4,5:1` | `7.41:1` | `7.76:1` | PASS |
| `--color-fg-muted` sobre `--color-surface-subtle` | `>= 4,5:1` | `7.03:1` | `6.91:1` | PASS |
| `--color-accent-text` sobre `--color-bg` (links) | `>= 4,5:1` | `4.95:1` | `7.83:1` | PASS |
| `--color-accent-text` sobre `--color-surface` | `>= 4,5:1` | `5.17:1` | `7.42:1` | PASS |
| `--color-accent-text` sobre `--color-surface-subtle` | `>= 4,5:1` | `4.70:1` | `6.97:1` | PASS |
| `--color-accent-text-hover` sobre `--color-bg` | `>= 4,5:1` | `6.42:1` | `11.03:1` | PASS |
| `--color-accent-text-hover` sobre `--color-surface-subtle` | `>= 4,5:1` | `6.10:1` | `9.82:1` | PASS |
| `--color-on-accent` sobre `--color-accent` (botão) | `>= 4,5:1` | `5.17:1` | `5.17:1` | PASS |
| `--color-on-accent` sobre `--color-accent-hover` | `>= 4,5:1` | `6.70:1` | `4.66:1` | PASS |
| `--color-accent` contra `--color-surface` (SC 1.4.11) | `>= 3,0:1` | `5.17:1` | `3.65:1` | PASS |
| `--color-accent-hover` contra `--color-surface` (SC 1.4.11) | `>= 3,0:1` | `6.70:1` | `4.04:1` | PASS |
| `--color-border-strong` sobre `--color-surface` (inputs) | `>= 3,0:1` | `4.83:1` | `3.90:1` | PASS |
| `--color-border-strong` sobre `--color-surface-subtle` | `>= 3,0:1` | `4.40:1` | `3.67:1` | PASS |
| `--color-ring` sobre `--color-bg` (foco teclado) | `>= 3,0:1` | `4.95:1` | `7.83:1` | PASS |
| `--color-success` sobre `--color-success-bg` | `>= 4,5:1` | `4.79:1` | `8.55:1` | PASS |
| `--color-warning` sobre `--color-warning-bg` | `>= 4,5:1` | `4.76:1` | `9.52:1` | PASS |
| `--color-danger` sobre `--color-danger-bg` | `>= 4,5:1` | `5.91:1` | `5.84:1` | PASS |
| `--color-danger` sobre `--color-surface` | `>= 4,5:1` | `6.47:1` | `6.82:1` | PASS |
| `--color-on-danger` sobre `--color-danger-solid` | `>= 4,5:1` | `6.47:1` | `4.83:1` | PASS |
| `--color-on-danger` sobre `--color-danger-hover` | `>= 4,5:1` | `8.31:1` | `5.55:1` | PASS |
| `--color-danger-solid` contra `--color-surface` (SC 1.4.11) | `>= 3,0:1` | `6.47:1` | `3.91:1` | PASS |
| `--color-danger-hover` contra `--color-surface` (SC 1.4.11) | `>= 3,0:1` | `8.31:1` | `3.40:1` | PASS |

---

## 3. Tipografia (Self-Hosted)

- **Família principal (`--font-sans`):** `Inter Variable`, fallback `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` — empacotada via `@fontsource-variable/inter` (subset `latin` + `latin-ext` para acentuação `pt-BR`, `font-display: swap`).
- **Família técnica (`--font-mono`):** `JetBrains Mono Variable`, fallback `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` — empacotada via `@fontsource-variable/jetbrains-mono` (`font-display: swap`), usada exclusivamente em blocos de código, código inline, badges/tags técnicas, métricas numéricas e metadados (`YYYY-MM`, tamanho do CV, breadcrumbs técnicos).
- **Por que self-hosted:** elimina chamadas externas a `fonts.googleapis.com` / `fonts.gstatic.com` (preserva `font-src 'self'` na CSP, evita envio de IP a terceiros em `RNF-09` e reduz latência de LCP em `RNF-01`, servindo `.woff2` imutável de `/_astro/*` via CloudFront).

### Escala Tipográfica

| Papel | Família | Tamanho (mobile → desktop) | Peso | Altura de linha | Tracking | Uso |
|-------|---------|----------------------------|------|-----------------|----------|-----|
| Display / Hero `h1` | `--font-sans` | `2.25rem` (`36px`) → `3.25rem` (`52px`) via `clamp()` | `700` | `1.12` | `-0.03em` | Título principal da Hero (`/`) com `text-wrap: balance` |
| Page Title `h1` | `--font-sans` | `1.875rem` (`30px`) → `2.5rem` (`40px`) | `700` | `1.18` | `-0.025em` | Título do Catálogo, Estudo de Caso, 404, Admin |
| Section Heading `h2` | `--font-sans` | `1.5rem` (`24px`) → `1.875rem` (`30px`) | `600` | `1.25` | `-0.02em` | Títulos de seção (Sobre, Habilidades, Projetos, Contato) |
| Card / Sub-seção `h3` | `--font-sans` | `1.125rem` (`18px`) → `1.25rem` (`20px`) | `600` | `1.35` | `-0.01em` | Título de card de projeto, grupo de habilidades |
| Lead / Subtítulo | `--font-sans` | `1.125rem` (`18px`) → `1.25rem` (`20px`) | `400` | `1.55` | `0` | Proposta de valor da Hero e resumo do estudo de caso |
| Body | `--font-sans` | `1rem` (`16px`) | `400` | `1.65` | `0` | Texto corrido e prosa Markdown (`max-width: 68ch`) |
| Body Small / UI | `--font-sans` | `0.875rem` (`14px`) | `400` / `500` | `1.5` | `0` | Rótulos de formulário, resumo de cards, navegação |
| Mono / Meta / Badge | `--font-mono` | `0.75rem` (`12px`) / `0.8125rem` (`13px`) | `500` | `1.4` | `0.01em` | Badges de área/stack, datas, tamanho do CV, métricas (`font-variant-numeric: tabular-nums`) |
| Code Block | `--font-mono` | `0.875rem` (`14px`) | `400` | `1.6` | `0` | Blocos de código com `overflow-x: auto` isolado |

---

## 4. Layout, Grade, Espaçamento, Bordas e Motion

### 4.1 Breakpoints e Containers (`RNF-04`: `360px` a `>= 1440px`)

| Breakpoint | Largura | Uso principal |
|------------|---------|---------------|
| Base (mobile) | `360px`–`639px` | Coluna única, padding lateral `1rem` (`16px`), menu mobile colapsável acessível |
| `sm` | `>= 640px` | Padding lateral `1.5rem` (`24px`), ações lado a lado |
| `md` | `>= 768px` | Grade de 2 colunas (cards/contato/skills), cabeçalho horizontal completo |
| `lg` | `>= 1024px` | Grade de 3 colunas (destaques na Home, 3 frentes em Habilidades, catálogo) |
| `xl` | `>= 1280px` | Container máximo `72rem` (`1152px`) para vitrines/admin; `48rem` (`768px`) para leitura de estudo de caso |

- **Proteção contra rolagem horizontal:** `overflow-x: clip` apenas no container de seção se necessário (nunca mascarando conteúdo), blocos `<pre>` com rolagem horizontal **interna** ao bloco (`overflow-x: auto; max-width: 100%`), URLs longas em mensagens com `overflow-wrap: anywhere` e `scroll-padding-top: calc(var(--header-height) + 1rem)` para foco e âncoras nunca ficarem encobertos pelo cabeçalho fixo (`--header-height: 4rem`).

### 4.2 Escala de Espaçamento, Raios e Elevação (Equilibrado Linear/Vercel)

- **Escala de espaçamento:** base `4px` (`--space-1: 0.25rem`, `--space-2: 0.5rem`, `--space-3: 0.75rem`, `--space-4: 1rem`, `--space-6: 1.5rem`, `--space-8: 2rem`, `--space-12: 3rem`, `--space-16: 4rem`, `--space-24: 6rem`).
- **Ritmo vertical entre seções públicas:** `4rem` (`64px`) em mobile e `6rem` (`96px`) em desktop, separadas por borda sutil `1px solid var(--color-border)` quando necessário.
- **Raios de borda (moderados `6–8px`):**
  - `--radius-sm: 4px` (badges/chips, código inline)
  - `--radius-md: 6px` (botões, inputs, tabs)
  - `--radius-lg: 8px` (cards, blocos de código, modais, galeria)
- **Elevação:** design predominantemente plano sustentado por contraste de superfície (`--color-bg` vs `--color-surface`) e borda `1px solid var(--color-border)`. Sombra apenas em diálogos modais/lightbox e dropdowns (`0 8px 24px -4px rgb(0 0 0 / 0.14)` no Light; borda `1px solid var(--color-border-strong)` + `0 12px 32px -4px rgb(0 0 0 / 0.55)` no Dark).

### 4.3 Ícones e Micro-interações

- **Ícones:** família única **Phosphor** (`weight="regular"`, `16px` em botões/badges, `20px` em navegação/ações). Ícones decorativos ao lado de texto recebem `aria-hidden="true"`; botões somente-ícone (toggle de tema, fechar modal, menu mobile) exigem `aria-label` explícito em `pt-BR` e área de toque mínima `44x44px`.
- **Motion (CSS puro, zero JS de animação):**
  - Rolagem suave entre âncoras da Home (`Sobre`, `Habilidades`, `Contato`, voltar ao topo): `html { scroll-behavior: smooth; }` (combinado a `scroll-padding-top: calc(var(--header-height) + 1rem)`).
  - Hover de botões/links/cards: `transition-colors duration-150 ease-out` (`150ms`), borda do card transiciona de `--color-border` para `--color-border-strong`.
  - Abertura de modal/lightbox (`<dialog>`): transição discreta de `opacity` (`150ms ease-out`).
  - **Regra obrigatória de acessibilidade (`RNF-03`):**
    ```css
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
    }
    ```

---

## 5. Anatomia dos Componentes e Padrões de Interface

### 5.0 Estados e Tokens dos Componentes Base

Todos os controles interativos implementam explicitamente os estados abaixo usando exclusivamente tokens semânticos CSS:

| Componente | Default | Hover | Focus (`focus-visible`) | Pressed (`active`) | Disabled / Loading / Error |
|------------|---------|-------|-------------------------|--------------------|----------------------------|
| `Button` (primário) | Fundo `--color-accent`, texto `--color-on-accent`, `--radius-md` | Fundo `--color-accent-hover` | `outline: 2px solid var(--color-ring); outline-offset: 2px` | Escala/contraste estável em `--color-accent-hover` + borda `1px solid var(--color-ring)` | `disabled`: `opacity: 0.55`, `cursor: not-allowed` (mantendo leitura identificável); `loading`: `aria-busy="true"` + spinner CSS |
| `Button` (secundário / outline) | Fundo `--color-surface`, texto `--color-fg`, borda `1px solid var(--color-border-strong)` | Fundo `--color-surface-subtle` | Anel `--color-ring` `2px` | Fundo `--color-surface-subtle` + borda `--color-fg-muted` | `disabled`: `opacity: 0.55`, `cursor: not-allowed` |
| `Button` (ghost / ícone) | Fundo transparente, texto `--color-fg-secondary`, alvo `>= 44×44px` | Fundo `--color-surface-subtle`, texto `--color-fg` | Anel `--color-ring` `2px` | Fundo `--color-border` | `disabled`: `opacity: 0.5`, `cursor: not-allowed` |
| `Button` (destrutivo) | Fundo `--color-danger-solid`, texto `--color-on-danger` | Fundo `--color-danger-hover` | Anel `--color-ring` `2px` | Fundo `--color-danger-hover` | `disabled`: `opacity: 0.55`, `cursor: not-allowed` |
| `Input` / `Textarea` / `Select` | Fundo `--color-surface`, texto `--color-fg`, borda `1px solid var(--color-border-strong)`, placeholder `--color-fg-muted` | Borda `--color-fg-muted` | Anel `--color-ring` `2px` + borda `--color-ring` | — | `error`: `aria-invalid="true"`, borda `--color-danger`, texto de erro `--color-danger` via `aria-describedby`; `disabled`: fundo `--color-surface-subtle`, `opacity: 0.65` |
| `Card` (projeto / conteúdo) | Fundo `--color-surface`, borda `1px solid var(--color-border)`, `--radius-lg` | Borda `--color-border-strong` (`150ms`) | Anel `--color-ring` no link principal | Borda `--color-fg-muted` | Estado vazio: borda tracejada `--color-border` + ação de recuperação |
| `Badge` / `Chip` | Fundo `--color-surface-subtle`, texto `--color-fg-secondary`, borda `1px solid var(--color-border)`, `--radius-sm` | — (ou `--color-border-strong` se clicável) | Anel `--color-ring` se interativo | — | Sem variação por cor de categoria; status usa ícone + texto + par semântico (`success`/`warning`/`danger`) |
| `FilterTab` / `AdminTab` | Inativo: `--color-surface-subtle`, `--color-fg-secondary`; Ativo (`aria-current="page"` / `aria-selected="true"`): `--color-accent`, `--color-on-accent` | Inativo: `--color-border-strong`; Ativo: `--color-accent-hover` | Anel `--color-ring` `2px` | Fundo `--color-accent-hover` | `disabled`: `opacity: 0.55` |
| `Alert` / `Banner` | Pares `--color-success`/`--color-success-bg`, `--color-warning`/`--color-warning-bg`, `--color-danger`/`--color-danger-bg` + ícone Phosphor | — | — | — | `role="status"` (sucesso/aviso) ou `role="alert"` (erro) |
| `Dialog` / `ConfirmDialog` | `<dialog>` nativo em `--color-surface`, borda `1px solid var(--color-border-strong)`, `--radius-lg`, backdrop escurecido | Botões internos seguem `Button` | Trap de foco nativo (`showModal()`), foco inicial em "Cancelar" em modais destrutivos | — | Fecha via `Escape` e devolve foco ao elemento acionador |

### 5.1 Navegação Global e Cabeçalho
- **Skip-link:** primeiro elemento focável da página (`"Pular para o conteúdo principal"` → `#conteudo-principal`), visualmente oculto (`sr-only`) e totalmente visível com alto contraste ao receber `:focus`.
- **Estrutura (`4rem` de altura, sticky com fundo sólido/translúcido sutil + borda inferior `1px`):**
  - Esquerda: nome/marca em texto (`--font-sans`, peso `600`) com link para `/`.
  - Centro/Direita (desktop `>= 768px`): `Sobre` (`/#sobre`), `Habilidades` (`/#habilidades`), `Projetos` (`/projetos`), `Contato` (`/#contato`) + botão acessível de alternância de tema (`aria-label="Alternar para tema escuro"` / `"Alternar para tema claro"`, `aria-pressed`).
  - Mobile (`< 768px`): botão de tema + menu hambúrguer (`aria-expanded`, `aria-controls`, `44x44px`, fechamento por `Escape`) **apenas quando necessário** (na Home, que possui 4 links de seção); em páginas secundárias com navegação direta (Catálogo `← Início`, Estudo de Caso `← Projetos`, Login e Editor), exibir ação direta limpa em 1 linha sem menu hambúrguer; no Painel `/admin`, barra superior em 1 linha + sub-barra horizontal de abas logo abaixo.

### 5.2 Seção Hero — Tipografia Forte e Direta
- **Sem foto obrigatória** (conforme alinhamento visual): foco total na hierarquia tipográfica, alinhada à esquerda dentro do container `max-w-4xl`.
- **Ordem visual:**
  1. Eyebrow técnico em `--font-mono` (`--color-fg-muted`): `Full-Stack · Ciência de Dados · RPA`.
  2. `<h1>` Display: nome + título de posicionamento direto.
  3. Subtítulo (`Lead`, `max-w-[60ch]`): proposta de valor objetiva em 1–2 frases.
  4. Barra de ações (`flex flex-wrap gap-3`):
     - Primário (`--color-accent` / `--color-on-accent`): **Ver projetos** (`/projetos`).
     - Secundário (`outline` com `--color-border-strong`): **Entrar em contato** (`/#contato`).
     - Secundário condicional (`RF-06`, oculto se não houver CV): **Baixar CV (PDF, X KB)** (`/cv`).

### 5.3 Sobre / Trajetória e Habilidades / Competências
- **Sobre / Trajetória (`RF-02`):** layout em 2 colunas no desktop (`lg:grid-cols-12`: 7 colunas para narrativa concisa + botão condicional de CV; 5 colunas para linha do tempo vertical limpa com borda esquerda `1px` e marcos de experiência/formação datados em `--font-mono`).
- **Habilidades / Competências (`RF-03`):** 3 colunas no desktop (`lg:grid-cols-3`, 1 coluna em mobile) — **Full-Stack**, **Ciência de Dados** e **RPA**. Cada bloco é um card `--color-surface` com borda `1px`, ícone Phosphor discreto, `<h3>` da frente, descrição curta e lista de tecnologias em chips neutros (`flex flex-wrap gap-2`, `whitespace-nowrap`).

### 5.4 Cards de Projeto, Badges Neutros, Filtros e Estados Vazios
- **Badges de área e tags:** fundo `--color-surface-subtle`, texto `--color-fg-secondary`, borda `1px solid var(--color-border)`, `--font-mono` `12px`, `rounded-[4px]`, `whitespace-nowrap`. Uniformes em todas as 3 frentes (sem código de cor por área).
- **Card de projeto (`RF-04`):**
  - Container `<article>` em `--color-surface`, `border`, `rounded-[8px]`, `overflow-hidden`.
  - Capa em `aspect-video` (`16:9`) com `width`/`height` explícitos (evitando CLS `RNF-01`), `object-cover` e `alt` obrigatório (`RB-07`).
  - Corpo (`p-5`): linha de metadados (badges de área + mês/ano opcional em `--font-mono`), `<h3>` com link estendido ao estudo de caso, resumo truncado limpo (2–3 linhas), até 4–5 tags principais em chips neutros (`flex-wrap`).
- **Barra de filtros (`/projetos`):** links `<a>` estilizados como botões segmentados (`Todas`, `Full-Stack`, `Ciência de Dados`, `RPA`) refletindo `?area=...` na URL, usando `aria-current="page"` no filtro ativo (fundo `--color-accent`, texto `--color-on-accent`).
- **Estados vazios (`RB-03`, `Cenários 4.3 / 4.6`):** card centralizado com borda tracejada ou sutil `1px`, ícone Phosphor `24px`, título claro, texto objetivo e ação de recuperação (`"Ver todas as áreas"` no filtro vazio ou `"Entrar em contato"` quando houver 0 projetos publicados).

### 5.5 Página de Estudo de Caso e Lightbox Acessível
- **Container de leitura:** `max-w-3xl` (`768px`) para texto técnico confortável (`65–70ch`) e largura expandida (`max-w-5xl`) para capa e galeria.
- **Cabeçalho do estudo de caso (`RF-05`):** breadcrumb `<nav aria-label="Trilha de navegação">` (`Início > Projetos > Título`), badges de área + mês/ano, `<h1>`, resumo, botões opcionais **Ver Demo** e **Repositório** (ocultos se vazios — NDA `RB-11`), seguidos da capa (`fetchpriority="high"`, `aspect-video`).
- **Corpo estruturado:** 3 seções numeradas com `<h2>` (`1. Contexto e Problema`, `2. Solução Adotada`, `3. Resultados e Métricas`) renderizando HTML sanitizado do Markdown (tipografia `.prose-tech` customizada com listas claras, links em `--color-accent-text` / `--color-accent-text-hover` sublinhados com contraste AA, blocos de código `.shiki` com borda `1px` e `overflow-x: auto`), seguido de `4. Competências e Stack` (chips neutros) e `5. Galeria` (grade `2–3` colunas com `loading="lazy"`).
- **Lightbox da galeria:** implementado com `<dialog>` nativo (`showModal()`), trap de foco nativo, fechamento por `Escape` ou clique no backdrop, botões Anterior/Próximo (`44x44px`, setas do teclado `ArrowLeft`/`ArrowRight`), legenda exibindo o `alt text` e devolução automática de foco ao botão acionador ao fechar.

### 5.6 Seção de Contato e Formulário
- **Layout desktop (`lg:grid-cols-12`, `RF-07`, `RF-08`, `RNF-09`):**
  - Coluna esquerda (5 col): convite direto + lista de canais diretos (**LinkedIn**, **GitHub**, **E-mail** + botão `"Copiar e-mail"` com feedback visual e `aria-live="polite"` anunciando `"E-mail copiado para a área de transferência"`). Sem WhatsApp no MVP.
  - Coluna direita (7 col): card do formulário com campos `Nome`, `E-mail`, `Mensagem` (rótulos `<label>` visíveis acima do campo, nunca apenas placeholder; borda `--color-border-strong`), widget **Cloudflare Turnstile** sincronizado ao tema ativo (`light`/`dark`), aviso explícito de privacidade LGPD (finalidade + retenção de até 12 meses ou exclusão sob demanda) e botão primário **Enviar mensagem** com estado `disabled` + spinner CSS durante o envio (`aria-busy="true"`).
- **Erros e confirmações:** resumo de erro no topo do formulário (`role="alert"`) + mensagem inline vinculada via `aria-describedby` e `aria-invalid="true"` em cada campo inválido; confirmação de sucesso em banner `--color-success-bg` com ícone + texto (`role="status"`).

### 5.7 Painel Administrativo (`/admin`)
- **Mesmos tokens visuais do site público**, com densidade levemente ajustada para produtividade (`--space-3`–`--space-4` em listas e tabelas) e foco em usabilidade móvel (`>= 360px`) para Caixa de Entrada e troca rápida de status de projetos (`RF-10`–`RF-14`, `RNF-03`, `RNF-04`):
  - **Navegação `/admin`:** barra superior simples (`Projetos`, `CV`, `Mensagens (N não lidas)`, `Backup`, botão `Sair`), colapsável/rolável sem quebra em `360px`.
  - **Lista de projetos:** em desktop (`>= 768px`) exibe tabela limpa; em mobile (`< 768px`) converte automaticamente para **cards empilhados** (zero rolagem horizontal bloqueante), mantendo visíveis Título, Status (badge com ícone + texto `"Publicado"` / `"Rascunho"`), Destaque e botões `Editar`, `Preview`, `Publicar/Ocultar` e `Excluir`.
  - **Editor de projeto:** dividido em blocos lógicos (Identificação & Slug, Conteúdo Markdown com guia discreta de formatação e alerta de campos obrigatórios para publicar vs. rascunho, Mídia com dropzone + `<progress>` nativo + campo de `alt text` obrigatório para publicar, Links opcionais NDA) + barra de ações sticky no rodapé (`Salvar rascunho`, `Pré-visualizar`, `Publicar`).
  - **Caixa de entrada (`RF-13`):** cards empilhados desde `360px`; mensagens não lidas destacadas por indicador textual (`"Não lida"`) + barra lateral de `3px` em `--color-accent` + título em peso `600` (nunca só cor); alerta explícito em `--color-warning-bg` com ícone quando `emailDeliveryStatus !== 'sent'`; botões `Marcar como lida/não lida` e `Excluir`.
  - **Modais destrutivos e aviso de alterações não salvas:** `<dialog>` acessível (`role="alertdialog"`, foco inicial no botão seguro `"Cancelar"`, fechamento por `Escape`, botão destrutivo usando exclusivamente `--color-danger-solid` / `--color-danger-hover` / `--color-on-danger`).

---

## 6. Acessibilidade

- **Conformidade WCAG 2.1 AA:** 100% dos pares texto/fundo `>= 4,5:1` e componentes/bordas interativas/hover/foco `>= 3,0:1` em Light e Dark (Seção 2.4), incluindo syntax highlighting Shiki via classes CSS (Seção 2.3).
- **Teclado e foco:** skip-link para `#conteudo-principal`, anel `focus-visible` `2px solid var(--color-ring)` com `outline-offset: 2px` nunca encoberto pelo cabeçalho sticky (`scroll-padding-top`), trap de foco e fechamento por `Escape` em `<dialog>` (lightbox e modais destrutivos) com devolução de foco ao acionador.
- **Semântica e ARIA:** landmarks HTML5 (`header`, `nav`, `main`, `footer`), `<label>` explícito em todos os campos, `aria-invalid`/`aria-describedby` em erros de formulário, `aria-live="polite"` / `role="alert"` / `role="status"` para feedback dinâmico, `aria-hidden="true"` em ícones decorativos e `aria-label` em `pt-BR` para botões somente-ícone.
- **Alvos de toque e movimento:** área mínima `44×44px` em botões de ícone e controles mobile; `@media (prefers-reduced-motion: reduce)` anulando transições e animações globalmente.

---

## 7. SEO

- **Hierarquia única de headings (`h1`–`h6`):** exatamente um `<h1>` por página (`/`, `/projetos`, `/projetos/:slug`, `404`, `/admin/**`), seguido por `<h2>` de seção e `<h3>` de subseção/card sem pular níveis.
- **HTML semântico e metadados:** `lang="pt-BR"`, `<title>`, `meta description`, Open Graph (`og:*`), Twitter Cards, `<link rel="canonical">` baseado em `PUBLIC_SITE_URL` e JSON-LD (`Person` em `/`, `CreativeWork` + `BreadcrumbList` em `/projetos/:slug`) entregues no HTML SSR inicial; `/admin/**` e `404` marcados com `noindex, nofollow`.
- **Mídia e Core Web Vitals (anti-CLS / LCP):** `alt` descritivo obrigatório em todas as imagens de projetos publicados (`RB-07`), dimensões explícitas (`width`/`height` + `aspect-video`) reservadas antes do carregamento (`CLS <= 0,1`), `fetchpriority="high"` na capa LCP e `loading="lazy"` na galeria.
- **Fontes eficientes:** `Inter Variable` e `JetBrains Mono Variable` self-hosted em `/_astro/*.woff2` com `font-display: swap` e cache imutável via CloudFront (`max-age=31536000, immutable`), evitando latência de terceiros.

---

## 8. Checklist Pré-Entrega UI/UX (`ui-ux-pro-max`)

- [ ] Nenhum emoji usado como ícone de interface (apenas SVG Phosphor com `aria-hidden="true"` quando decorativo).
- [ ] Zero cores hexadecimais hardcoded fora dos tokens CSS; conjunto 100% simétrico de variáveis em Light e Dark com 100% dos pares testados `>= 4,5:1` / `>= 3,0:1` (incluindo hover).
- [ ] Fontes `Inter` e `JetBrains Mono` self-hosted em `/_astro/*.woff2` (zero Google Fonts externo em runtime).
- [ ] Realce de código Shiki 100% via classes CSS (zero `style="..."` inline).
- [ ] Foco teclado (`focus-visible`) visível e não encoberto pelo cabeçalho sticky em todos os controles interativos.
- [ ] Áreas de toque `>= 44x44px` em botões de ícone e controles mobile.
- [ ] Zero rolagem horizontal não intencional de `360px` a `>= 1440px` nas páginas públicas e nas tarefas prioritárias do `/admin`.
- [ ] `prefers-reduced-motion: reduce` respeitado globalmente; tema inicial via `prefers-color-scheme` sem FOUC.
- [ ] Todas as imagens com `alt text` obrigatório em projetos publicados e dimensões/proporção reservadas (`CLS <= 0,1`).

---

## Rastreia
- Decisões: [[00-perguntas-em-aberto#^pq-06|PQ-06]] · [[04-insumo-design#Fechamento das preferências visuais (PQ-06)]] · [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]]
- Fases: [[engenharia-software/03-arquitetura]] · [[engenharia-software/04-design-modulos]]
