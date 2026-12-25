---
fase: 4
titulo: Design de Módulos
data: 2026-12-25
status: validado
---

# Fase 4 — Design de Módulos

> **Status:** validado
> **Fase:** 4 de 8

## Kanban
| Card | Título | Status |
|------|--------|--------|

> Sem board no GitHub configurado.

## Objetivo
Detalhar a estrutura interna do monolito modular definido em [[03-arquitetura]] — árvore de diretórios, responsabilidades de cada módulo, tipos de domínio, schemas de validação, catálogo de erros, portas abstratas de `Application`, assinaturas dos casos de uso, pipeline HTTP/middlewares, resolução dos 3 riscos técnicos transferidos da Fase 3 (`/healthz`, assets estáticos sob `X-Origin-Verify` e CSP estrita compatível com cache + ilhas Astro + Turnstile) e o sistema visual completo em [[DESIGN]] (resolvendo `PQ-06`) — ainda sem escrever código de implementação (Fase 5).

## Conteúdo

### Sistema visual (`PQ-06`)

> **Status:** `Confirmado` (validado item a item no Gate humano final em 2026-12-25, incluindo os 6 protótipos HTML navegáveis no EngStudio) · **Origem:** [[DESIGN]], [[04-insumo-design#Fechamento das preferências visuais (PQ-06)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]].

O sistema visual detalhado foi formalizado em **[[DESIGN]]** (`doc/vault/design/DESIGN.md`) seguindo a skill `ui-ux-pro-max`:
- **Estética:** Minimalista Técnico (Dark + Light, estilo Vercel/Linear) com base neutra zinco/grafite (`#FAFAFA`/`#FFFFFF` no Light; `#09090B`/`#111113` no Dark), azul técnico (`#2563EB`/`#1D4ED8` no Light; `#2563EB`/`#336BF0` sólido e `#60A5FA`/`#93C5FD` texto/foco no Dark), conjunto 100% simétrico de tokens CSS (incluindo `--color-danger-solid`, `--color-danger-hover`, `--color-accent-text-hover`, `--color-bg-alt`, `--color-grid-line` e `--color-hero-glow` em ambos os temas), **background técnico Opção 1** (grid `48x48px` com `radial-mask` + glow azul discreto no topo + faixas alternadas na Home), navegação mobile limpa (hambúrguer apenas na Home `< 640px`, rolagem suave respeitando `prefers-reduced-motion`) e badges neutros uniformes nas 3 frentes (`Full-Stack`, `Ciência de Dados`, `RPA`).
- **Tipografia self-hosted:** `Inter Variable` (títulos e corpo) + `JetBrains Mono Variable` (código, tags, datas e métricas) via `@fontsource-variable/*` empacotadas em `/_astro/*.woff2` (`font-src 'self'`, zero Google Fonts externo em runtime).
- **Conformidade WCAG 2.1 AA:** todos os pares de cores (Light, Dark, estados hover sobre `--color-surface` e syntax highlighting Shiki via classes CSS sem `style=""` inline) foram verificados matematicamente com razão `>= 4,5:1` (texto normal) e `>= 3,0:1` (componentes/bordas interativas/hover/foco).
- **Hero:** tipografia forte e direta sem foto obrigatória, foco imediato em posicionamento e CTAs.

---

### Estrutura de pastas e regras de fronteira

O monolito modular aplica **dependência estritamente unidirecional** entre as 4 camadas da Fase 3, reforçada na Fase 5 por `tsconfig.json` estrito (`strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `verbatimModuleSyntax: true`) e regra ESLint de fronteiras entre módulos (`no-restricted-imports`):

```text
src/
├── domain/                         # Camada 1: Domínio puro (TS + Zod; zero I/O, zero SDK AWS/HTTP)
│   ├── errors/
│   │   └── appError.ts             # AppError e catálogo fechado AppErrorCode
│   ├── project/
│   │   ├── projectTypes.ts         # Project, ProjectSummary, ImageAsset, ProjectMediaInput, ProjectArea, ProjectStatus
│   │   ├── projectSchemas.ts       # Schemas Zod (draft vs published, criação, atualização, query area)
│   │   ├── projectRules.ts         # Ordenação determinística, seleção Home, invariantes RB-04/07/08/11
│   │   └── slug.ts                 # Normalização NFD, validação e sugestão de desambiguação
│   ├── cv/
│   │   └── cvTypes.ts              # CvRecord e schema Zod
│   ├── contact/
│   │   ├── contactTypes.ts         # ContactMessage, ContactInput, EmailDeliveryStatus
│   │   └── contactSchemas.ts       # Validação de formulário + honeypot + LGPD
│   ├── auth/
│   │   ├── authTypes.ts            # OwnerCredential, AdminSession, RecoveryToken, RateLimitState
│   │   └── authSchemas.ts          # Schemas de login, recuperação e redefinição de senha
│   ├── upload/
│   │   ├── uploadTypes.ts          # UploadPurpose, StagedUpload, VerifiedMediaKind
│   │   ├── uploadSchemas.ts        # Validação de presign e confirm (uploadId UUIDv4 estrito)
│   │   └── magicBytes.ts           # Detector puro em Uint8Array (JPEG, PNG, WebP, AVIF incl. mif1, PDF; nega SVG)
│   ├── backup/
│   │   └── backupTypes.ts          # BackupPayloadV1 (schemaVersion "1.0" + mediaManifest)
│   ├── content/
│   │   ├── markdown.ts             # Markdown -> shiki/core (JS engine + codeToTokens/HAST classes) -> sanitizador HTML
│   │   └── profileContent.ts       # Conteúdo estático tipado (Hero, Sobre/Trajetória, Habilidades, Links)
│   ├── seo/
│   │   └── seoTypes.ts             # SeoMetadata, JsonLdPerson, JsonLdCreativeWork, JsonLdBreadcrumbList
│   └── security/
│       └── ipNormalizer.ts         # Extrai { rawIp, rateLimitKeyIp } sem porta de CloudFront-Viewer-Address + /64 IPv6
│
├── application/                    # Camada 2: Casos de uso e portas (depende APENAS de domain/)
│   ├── ports/
│   │   ├── projectRepository.ts    # Persistência atômica de projetos + lock de slug + GSI1 + BatchGet
│   │   ├── cvRepository.ts         # Leitura/gravação/remoção de CONFIG#CV
│   │   ├── messageRepository.ts    # Persistência, status de e-mail, listagem paginada e exclusão em INBOX
│   │   ├── authRepository.ts       # Credencial, sessões e transação atômica de recuperação
│   │   ├── rateLimitRepository.ts  # Contadores atômicos de login, recuperação e contato
│   │   ├── stagedUploadRepository.ts # Registro TTL de uploads verificados em staging
│   │   ├── mediaStoragePort.ts     # Presigned PUT/GET, Head+Range, CopyObject Replace, DeleteObjects
│   │   ├── emailNotifierPort.ts    # Notificação de contato e link de recuperação
│   │   ├── antiSpamVerifierPort.ts # Verificação server-side de token Turnstile
│   │   ├── cacheInvalidatorPort.ts # Invalidação seletiva best-effort CloudFront
│   │   ├── secretsProviderPort.ts  # Leitura em cache RAM do JSON de segredos SSM
│   │   └── systemPorts.ts          # ClockPort, IdGeneratorPort (ULID/UUID/token), PasswordHasherPort, LoggerPort
│   └── use-cases/
│       ├── public/                 # GetHomeDataUseCase, ListPublishedProjectsUseCase, GetPublishedProjectBySlugUseCase,
│       │                           # GetSitemapEntriesUseCase, ResolveCvDownloadUseCase, SubmitContactMessageUseCase
│       ├── auth/                   # LoginAdminUseCase, ValidateAdminSessionUseCase, GetAdminMeUseCase, LogoutAdminUseCase,
│       │                           # RequestPasswordRecoveryUseCase, ConfirmPasswordRecoveryUseCase
│       ├── admin-projects/         # ListAdminProjectsUseCase, GetAdminProjectUseCase, CreateProjectUseCase,
│       │                           # UpdateProjectUseCase, DeleteProjectUseCase
│       ├── admin-media/            # PresignUploadUseCase, ConfirmUploadUseCase, GetAdminCvUseCase, DeleteCvUseCase
│       └── admin-inbox/            # ListInboxMessagesUseCase, ToggleMessageReadUseCase, DeleteInboxMessageUseCase,
│                                   # ExportBackupUseCase
│
├── infrastructure/                 # Camada 3: Adaptadores concretos (depende de application/ports e domain/)
│   ├── config/
│   │   ├── env.ts                  # Validação Zod das env vars não-sensíveis (PORT, HOST, PUBLIC_SITE_URL, RESEND_FROM_EMAIL, etc.)
│   │   └── ssmSecretsProvider.ts   # 1 GetParameter JSON (<=4 KB) + cache RAM + validação Zod
│   ├── dynamodb/
│   │   ├── client.ts               # DynamoDBDocumentClient singleton
│   │   ├── keyBuilder.ts           # Construtor centralizado de PK/SK/GSI1PK/GSI1SK
│   │   ├── dynamoProjectRepo.ts    # TransactWriteItems (slug lock), GSI1 INCLUDE, BatchGetItem c/ retry
│   │   ├── dynamoCvRepo.ts         # CONFIG#CV
│   │   ├── dynamoMessageRepo.ts    # INBOX com loop LastEvaluatedKey + filtro expiresAt > now + updateEmailDelivery
│   │   ├── dynamoAuthRepo.ts       # AUTH#OWNER, SESSIONS#OWNER (debounce 5m), RECOVERY transacional
│   │   ├── dynamoRateLimitRepo.ts  # RL#<scope>#<key> com incremento atômico, reset pós-expiração e check em código
│   │   └── dynamoStagedUploadRepo.ts # STAGED_UPLOAD#<id> TTL 24h
│   ├── storage/
│   │   └── r2MediaStorage.ts       # S3Client (forcePathStyle: true) sobre portfolio-staging e portfolio-media
│   ├── email/
│   │   └── resendEmailNotifier.ts  # SDK/HTTP Resend usando RESEND_FROM_EMAIL (sem vazar HTML não escapado)
│   ├── security/
│   │   ├── turnstileVerifier.ts    # Verificação POST siteverify usando rawIp (sem /64) com timeout curto
│   │   ├── scryptPasswordHasher.ts # crypto.scrypt nativo Node 22 + timingSafeEqual
│   │   └── cryptoIdGenerator.ts    # ULID monotônico, UUIDv4, token 256-bit + SHA-256 + HMAC-SHA256
│   ├── cdn/
│   │   └── cloudfrontInvalidator.ts # CreateInvalidation best-effort (erros logados sem quebrar mutação)
│   ├── logging/
│   │   └── logger.ts               # Logger estruturado JSON p/ CloudWatch com redação obrigatória de segredos e PII
│   └── container.ts                # Composition root (singleton compartilhado via Symbol.for + stub SOMENTE em test/build CSP)
│
├── presentation/                   # Camada 4: HTTP, SSR, estilos e ilhas React (depende de application/ e domain/)
│   ├── http/
│   │   ├── errorMapper.ts          # AppError -> status HTTP + JSON padronizado { error: { code, message, ... } }
│   │   ├── cookies.ts              # Parse/serialize/clear cookie admin (HttpOnly; Secure; SameSite=Lax; Path=/admin)
│   │   ├── csrfGuard.ts            # Validação estrita Origin (sem fallback se divergir) / Referer só se Origin ausente + Content-Type JSON
│   │   ├── cspBuilder.ts           # Montagem de CSP a partir de dist/server/csp-hashes.json e env.R2_ACCOUNT_ID por perfil de rota
│   │   ├── jsonLd.ts               # Construtores JSON-LD (Person, CreativeWork, BreadcrumbList) + serializeJsonLd (< -> \u003c)
│   │   ├── themeScript.ts          # Constante única THEME_INIT_SCRIPT (anti-FOUC) usada no layout e no hash CSP
│   │   ├── cacheHeaders.ts         # Presets de Cache-Control e X-Robots-Tag por tipo de rota
│   │   ├── requestIp.ts            # Extração opcional em requestContext + requireClientIp fail-closed para endpoints com rate limit
│   │   └── adminApiClient.ts       # Wrapper fetch do /admin (sempre envia Content-Type: application/json, trata 401 e Blob backup)
│   ├── layouts/
│   │   ├── PublicLayout.astro      # HTML5, lang="pt-BR", meta SEO/OG/JSON-LD, THEME_INIT_SCRIPT, skip-link
│   │   └── AdminLayout.astro       # Casca HTML mínima /admin (noindex, THEME_INIT_SCRIPT, sem barra de abas em login/recuperar)
│   ├── components/
│   │   ├── public/                 # Header, Footer, Hero, AboutSection, SkillsSection, ProjectCard, AreaFilter,
│   │   │                           # CaseStudyView (reutilizado no preview), GalleryLightbox (<dialog>), EmptyState
│   │   ├── shared/                 # Button, Badge, Alert, ConfirmDialog (<dialog>), Icon (Phosphor SVG)
│   │   └── islands/                # Ilhas React (client:visible ou client:load)
│   │       ├── ContactFormIsland.tsx        # Única ilha React nas páginas públicas (em /, client:visible)
│   │       ├── AdminLoginIsland.tsx         # Tela /admin/login (client:load)
│   │       ├── AdminRecoveryIsland.tsx      # Tela /admin/recuperar (client:load)
│   │       └── AdminAppIsland.tsx           # Ilha única shell do /admin: barra de abas + contador Mensagens(N) + botão Sair
│   │                                        # + abas Projetos/Editor/CV/Mensagens/Backup + guarda EX-12 + preservação 401 EX-02
│   │           # Subcomponentes internos em presentation/components/admin/:
│   │           # AdminProjectsView, AdminProjectEditorView, AdminCvView, AdminInboxView, AdminBackupView
│   └── styles/
│       ├── tokens.css              # CSS Custom Properties Light + Dark (espelho exato de DESIGN.md)
│       ├── global.css              # Tailwind CSS + base tipográfica + .prose-tech + prefers-reduced-motion
│       └── shiki.css               # Classes .tok-* ligadas às variáveis --code-* (zero inline styles)
│
├── pages/                          # Rotas Astro SSR e API endpoints (delegam para use-cases)
│   ├── index.astro                 # GET /
│   ├── projetos/
│   │   ├── index.astro             # GET /projetos (?area=...)
│   │   └── [slug].astro            # GET /projetos/:slug (200 ou 404 real)
│   ├── 404.astro                   # Página 404 amigável (noindex, no-store)
│   ├── cv.ts                       # GET /cv -> 302 para R2 ou 404
│   ├── sitemap.xml.ts              # GET /sitemap.xml
│   ├── robots.txt.ts               # GET /robots.txt
│   ├── api/
│   │   └── contact.ts              # POST /api/contact
│   └── admin/
│       ├── login.astro             # GET /admin/login (exceção pública)
│       ├── recuperar.astro         # GET /admin/recuperar (exceção pública)
│       ├── index.astro             # GET /admin (monta AdminAppIsland)
│       ├── projetos/
│       │   └── [id]/
│       │       └── preview.astro   # GET /admin/projetos/:id/preview (usa CaseStudyView compartilhado)
│       └── api/
│           ├── auth/               # login.ts, logout.ts, me.ts, recovery/request.ts, recovery/confirm.ts
│           ├── projects/           # index.ts (GET/POST), [id].ts (GET/PATCH/DELETE)
│           ├── uploads/            # presign.ts, confirm.ts
│           ├── cv.ts               # GET/DELETE /admin/api/cv
│           ├── messages/           # index.ts (GET), [id].ts (PATCH/DELETE)
│           └── backup/
│               └── export.ts       # GET /admin/api/backup/export
│
├── middleware.ts                   # Pipeline HTTP Astro (requestContext -> securityHeaders -> csrf -> adminAuth)
└── server/
    └── server.ts                   # Bootstrap node:http envolvendo @astrojs/node (mode: 'middleware')

scripts/
├── generate-csp-hashes.ts          # Script pós-build (NODE_ENV=test + CSP_HASH_EXTRACTION_MODE=1): renderiza SSR in-memory e gera dist/server/csp-hashes.json
└── bootstrap-owner.ts              # CLI único da Fase 7 para gravar AUTH#OWNER no DynamoDB (fora do Git/IaC)
```

#### Módulos/pacotes, limites e escopo negativo

| Módulo / Camada | Responsabilidade | O que NÃO faz (fora de escopo) | Depende de | Status | Origem |
|-----------------|------------------|--------------------------------|------------|--------|--------|
| `src/domain/*` | Entidades, schemas Zod, regras puras (`RB-01`–`RB-12`), slug, Markdown/Shiki+sanitização, magic bytes, normalização de IP e tipos SEO | Não executa I/O, não acessa DynamoDB/R2/SSM/Resend, não lê `process.env` nem conhece HTTP/Astro | Apenas `domain/*`, `zod` e libs puras de parsing/sanitização | Confirmado | [[03-arquitetura#Arquitetura em camadas (Monolito Modular)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `src/application/*` | Portas abstratas e casos de uso orquestrando transações, rollback compensatório, rate limits e invalidação best-effort | Não instancia SDKs da AWS/R2/Resend, não formata respostas HTTP/HTML nem lê cookies/headers diretamente | `domain/*` e `application/ports/*` | Confirmado | [[03-arquitetura#Arquitetura em camadas (Monolito Modular)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `src/infrastructure/*` | Adaptadores concretos (DynamoDB, R2, Resend, Turnstile, SSM, CloudFront, `scrypt`, `logger` com redação, `env.ts` e `container.ts`) | Não contém regras de negócio (`RB-*`), não renderiza UI/HTML nem valida CSRF/cookies HTTP | `domain/*`, `application/ports/*`, SDKs externos e `node:crypto` | Confirmado | [[03-arquitetura#Arquitetura em camadas (Monolito Modular)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `src/presentation/*`, `src/pages/*`, `src/middleware.ts`, `src/server/*` | Bootstrap `node:http`, middlewares HTTP (`securityHeaders`, `errorMapper`, `csrfGuard`, `adminAuthGuard`), SSR Astro, JSON-LD seguro, CSS e ilhas React | Não acessa adaptadores concretos de `infrastructure/*` diretamente (somente via `container.ts` em `pages/*`/`middleware.ts`/`server.ts`) nem duplica regras puras de `domain/*` | `domain/*`, `application/*`, `presentation/*` (e `container.ts` nos entrypoints) | Confirmado | [[03-arquitetura#Arquitetura em camadas (Monolito Modular)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |

| Regra de fronteira | Permitido importar | Proibido importar | Status | Origem |
|--------------------|--------------------|-------------------|--------|--------|
| `domain/*` | Outros módulos de `domain/*`, `zod`, bibliotecas puras de parsing/sanitização (`shiki/core`, parser Markdown, sanitizador HTML) | `application/*`, `infrastructure/*`, `presentation/*`, `@aws-sdk/*`, `astro:*`, `node:http` | Confirmado | [[03-arquitetura#Arquitetura em camadas (Monolito Modular)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `application/*` | `domain/*`, `application/ports/*` | `infrastructure/*`, `presentation/*`, `@aws-sdk/*`, `astro:*`, `node:http` | Confirmado | [[03-arquitetura#Arquitetura em camadas (Monolito Modular)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `infrastructure/*` | `domain/*`, `application/ports/*`, SDKs externos (`@aws-sdk/*`, Resend), `node:crypto` | `presentation/*`, `pages/*` | Confirmado | [[03-arquitetura#Arquitetura em camadas (Monolito Modular)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `presentation/*` e `pages/*` | `domain/*`, `application/*`, `presentation/*`; apenas `pages/*`, `middleware.ts` e `server/server.ts` consomem `infrastructure/container.ts` (composition root) | Adaptadores concretos (`infrastructure/dynamodb/*`, `r2MediaStorage`, etc.) diretamente | Confirmado | [[03-arquitetura#Arquitetura em camadas (Monolito Modular)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |

#### Configuração de ambiente não-sensível (`src/infrastructure/config/env.ts`)

| Variável | Obrigatória | Papel | Status | Origem |
|----------|-------------|-------|--------|--------|
| `NODE_ENV` | Sim (`development\|test\|production`) | Controla modo de runtime (`production` exige `X-Origin-Verify`, `csp-hashes.json` íntegro e `CloudFront-Viewer-Address` fail-closed nos endpoints de rate limit) | Confirmado | [[03-arquitetura#Visão geral da arquitetura e topologia]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `HOST` / `PORT` | Opcional (`127.0.0.1` / `8080`) | Endereço e porta do bootstrap `src/server/server.ts` | Confirmado | [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `AWS_LWA_READINESS_CHECK_PATH` / `AWS_LWA_PORT` | Sim na Lambda (`/healthz` / `8080`) | Configura o AWS Lambda Web Adapter para checar `/healthz` em vez do padrão `/` (que retornaria `403` sem `X-Origin-Verify`) | Confirmado | [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `PUBLIC_SITE_URL` | Sim (`https://...`) | Origem canônica para SEO (`canonical`, `sitemap.xml`), validação CSRF e links de recuperação | Confirmado | [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `MEDIA_PUBLIC_URL` | Sim (`https://media.<dominio>`) | Origem pública dos ativos validados no Cloudflare R2 (`portfolio-media`) | Confirmado | [[03-arquitetura#Visão geral da arquitetura e topologia]] |
| `R2_ACCOUNT_ID` | Sim em prod | Identificador de conta Cloudflare usado no endpoint path-style `https://<account_id>.r2.cloudflarestorage.com` (não sensível: exposto na CSP de `/admin/**` e nas URLs presigned; desacopla `cspBuilder.ts` de `SecretsProviderPort`) | Confirmado | [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `RESEND_FROM_EMAIL` | Sim em prod | Endereço remetente verificado no Resend (ex.: `Portfolio <noreply@dominio>`) usado no cabeçalho `from` em `resendEmailNotifier.ts` | Confirmado | [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `TURNSTILE_SITE_KEY` | Sim | Chave pública do widget Cloudflare Turnstile renderizada no `ContactFormIsland` | Confirmado | [[03-arquitetura#Visão geral da arquitetura e topologia]] |
| `AWS_REGION`, `DYNAMODB_TABLE_NAME`, `SSM_SECRETS_PARAM_NAME`, `CLOUDFRONT_DISTRIBUTION_ID` | Sim em prod | Identificadores não-sensíveis dos recursos AWS Always Free | Confirmado | [[03-arquitetura#Visão geral da arquitetura e topologia]] |
| `R2_MEDIA_BUCKET`, `R2_STAGING_BUCKET` | Sim em prod | Nomes dos buckets públicos e de staging no Cloudflare R2 | Confirmado | [[03-arquitetura#Visão geral da arquitetura e topologia]] |

---

### Resolução dos 3 riscos técnicos transferidos da Fase 3

#### 1. Bootstrap `node:http`, `/healthz` do AWS Lambda Web Adapter e assets estáticos sob `X-Origin-Verify`

> **Status:** `Confirmado` · **Origem:** [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]].

Na Fase 3, ficou pendente validar a entrega de `/_astro/*` e `public/*` sob `X-Origin-Verify` e o endpoint `/healthz` do LWA, pois o modo `standalone` padrão do `@astrojs/node` serve arquivos estáticos de `dist/client/` **antes** de acionar `src/middleware.ts` e não permite interceptar o readiness check local de forma explícita.

**Design adotado (`@astrojs/node` em `mode: 'middleware'` + `src/server/server.ts`):**
O mesmo adaptador `@astrojs/node` gera `dist/server/entry.mjs` exportando `handler(req, res, next)`, envolto por um servidor `node:http` mínimo (`src/server/server.ts`, ~75 linhas, zero dependências extras) escutando em `HOST = process.env.HOST ?? '127.0.0.1'` e `PORT = Number(process.env.PORT ?? 8080)` (com `AWS_LWA_READINESS_CHECK_PATH=/healthz` na Lambda):

```mermaid
flowchart TD
    REQ["Requisição HTTP em node:http (127.0.0.1:8080)"] --> H{"GET /healthz?"}
    H -->|Sim| LOOP{"remoteAddress em 127.0.0.1 / ::1 / ::ffff:127.0.0.1 SEM x-forwarded-for, cloudfront-viewer-address, x-forwarded-proto nem x-amzn-trace-id?"}
    LOOP -->|Sim - LWA Readiness| OK200["200 OK {status:ok} (no-store, noindex, sem tocar DDB/SSM)"]
    LOOP -->|Não - Chamada externa| OV
    H -->|Não| OV{"X-Origin-Verify válido via SHA-256 32B + timingSafeEqual (SSM indisponível -> 503; bypass só em development/test)?"}
    OV -->|Não| F403["403 Forbidden (JSON mínimo, no-store, nosniff, noindex)"]
    OV -->|Sim| PATH{"decodeURIComponent válido e sem null byte?"}
    PATH -->|Não| B400["400 Bad Request (no-store, nosniff, noindex)"]
    PATH -->|Sim| STATIC{"GET/HEAD, path.resolve em clientDir + path.sep e stat.isFile()?"}
    STATIC -->|Sim: /_astro/*| IMM["200 + Content-Type + Cache-Control: public, max-age=31536000, immutable + nosniff"]
    STATIC -->|Sim: public/* ex. favicon/og| PUB["200 + Content-Type + Cache-Control: public, max-age=86400, s-maxage=86400 + nosniff"]
    STATIC -->|Não| ASTRO["Delegar ao handler SSR do Astro (src/middleware.ts -> src/pages/*)"]
```

- **Segurança contra bypass, `RangeError`, duplo SSM e path traversal:** nenhuma rota pública, privada ou estática (`/_astro/*`, `/favicon.svg`, `/og-default.png`) pode ser baixada diretamente pela Lambda Function URL sem `X-Origin-Verify` válido. A comparação usa `crypto.timingSafeEqual` sobre digests `SHA-256` de tamanho fixo (32 bytes), eliminando qualquer `RangeError` por comprimentos divergentes; eventual falha transitória ao carregar segredos do SSM responde `503 SERVICE_UNAVAILABLE` sem derrubar o processo. Todas as respostas diretas de erro (`400`/`403`/`503`) emitidas pelo `server.ts` incluem `Cache-Control: no-store`, `X-Content-Type-Options: nosniff` e `X-Robots-Tag: noindex, nofollow`, e os arquivos estáticos servidos pelo `server.ts` recebem `X-Content-Type-Options: nosniff` (além de `Strict-Transport-Security` aplicado no `server.ts` e/ou Response Headers Policy do CloudFront na Fase 7). `/healthz` aceita `127.0.0.1`, `::1` e `::ffff:127.0.0.1` **somente** sem cabeçalhos de proxy/Lambda (`x-forwarded-for`, `cloudfront-viewer-address`, `x-forwarded-proto`, `x-amzn-trace-id`). O static serving valida `decodeURIComponent` em `try/catch` (`400`), rejeita `\0`, exige `resolved.startsWith(clientDir + path.sep)` e confirma `stat.isFile()`. No pipeline de build da Fase 5 (`npm run build`), `src/server/server.ts` é empacotado para `dist/server/server.mjs` (via `esbuild`, já que `astro build` em `mode: 'middleware'` gera apenas `dist/server/entry.mjs`). **Singleton compartilhado entre bundles:** para evitar que `server.mjs` e `entry.mjs` criem duas instâncias isoladas de `ssmSecretsProvider.ts` (o que faria 2 chamadas `SSM GetParameter` / 2 KMS Decrypt por cold start), o provider de segredos é armazenado e reutilizado via `globalThis[Symbol.for('portfolio.secretsProvider')]`, garantindo estritamente **1 chamada SSM por cold start** no mesmo processo Node.js.
- **Notas para Fase 7 (CloudFront Behaviors e Função de Borda):** (1) no Default Behavior (`*`), configurar `maxTTL >= 86400` para respeitar `s-maxage=86400` em `public/*` (mantendo `defaultTTL=0`, `minTTL=0`); (2) na Custom Origin Request Policy de `/admin/*` e `/api/*`, encaminhar explicitamente `Content-Type` junto a `Origin`, `Referer`, `Accept`, `Accept-Language`, `User-Agent` e `CloudFront-Viewer-Address` (sem `Host`) para garantir o funcionamento do `csrfGuard` inclusive em `DELETE` e `logout`; (3) na CloudFront Function, redirecionar `301` de `www.<dominio>` para o domínio canônico (`PUBLIC_SITE_URL`) garantindo que `Origin` sempre coincida com `allowedOrigin` no `csrfGuard`.
- **Sincronização documental pós-Gate:** após aprovação do Gate humano da Fase 4, sincronizar em [[03-arquitetura]] e [[00-perguntas-em-aberto#^pq-05|PQ-05]] todas as evoluções introduzidas na Fase 4 (listadas em `## Próximos passos`, conforme regra de ida e volta do `AGENTS.md`).

#### 2. Diretivas obrigatórias de `astro.config.mjs` (`checkOrigin` e `inlineStylesheets`)

> **Status:** `Confirmado` · **Origem:** [[03-arquitetura#Behaviors e políticas obrigatórias do Amazon CloudFront]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]].

Duas diretivas em `astro.config.mjs` são obrigatórias para a arquitetura SSR + CloudFront + CSP estrita:
1. **`security: { checkOrigin: false }`:** como a Origin Request Policy do CloudFront **omite `Host`** (evitando `403` na Lambda Function URL), `req.headers.host` recebido no servidor (`*.lambda-url.<região>.on.aws` / `127.0.0.1:8080`) diverge de `Origin` (`PUBLIC_SITE_URL`), o que faria o `checkOrigin: true` padrão do Astro bloquear todas as mutações antes do middleware. A proteção CSRF é assumida integralmente pelo `csrfGuard.ts` baseado em `new URL(PUBLIC_SITE_URL).origin`.
2. **`build: { inlineStylesheets: 'never' }`:** por padrão (`'auto'`), o Astro inlina folhas de estilo `< 4 KB` (como `shiki.css` em `/projetos/:slug` ou `<style>` de componentes) como tags `<style>` no HTML, o que quebraria `style-src-elem 'self'` nas páginas sem ilhas. Com `'never'`, 100% do CSS autoral e do Tailwind é emitido em arquivos externos `/_astro/*.css` imutáveis.

#### 3. CSP estrita compatível com Astro SSR (`output: 'server'`), `<astro-island>`, JSON-LD, Turnstile e Shiki

Como em `output: 'server'` o Astro não emite `.html` pré-renderizados em `dist/client/` e `<astro-island>` injeta tanto `<script>` inline (custom element) quanto `<style>astro-island,astro-slot,astro-static-slot{display:contents}</style>` (sem ler `Astro.locals.cspNonce`), adotamos extração determinística de hashes pós-build válida para todos os perfis:

- **Geração determinística pós-build sem circularidade (`scripts/generate-csp-hashes.ts`):** executado imediatamente após `astro build` com **`NODE_ENV=test` e `CSP_HASH_EXTRACTION_MODE=1`** (flag explicitamente ignorada/recusada se `NODE_ENV === 'production'`). Nesse modo exclusivo de build: (a) `container.ts` fornece um container *in-memory* stub (sem AWS/R2) cujo projeto stub em `/projetos/stub-slug` inclui ao menos um bloco de código realçado pelo Shiki e JSON-LD; (b) `cspBuilder.ts` omite a leitura do arquivo `csp-hashes.json` ainda não gerado; (c) o script chama o `handler(req, res, next)` de `dist/server/entry.mjs` para as rotas representativas `/`, `/projetos`, `/projetos/stub-slug` e `/admin/login`; (d) extrai todos os `<script>` **executáveis** inline (ignorando explicitamente blocos de dados não executáveis como `<script type="application/ld+json">`, isentos de `script-src`) e todos os `<style>` inline; (e) valida que apenas `THEME_INIT_SCRIPT` e o runtime estático `<astro-island>` (incluindo o custom element e os snippets por diretiva `self.Astro.visible` em `/` e `self.Astro.load` em `/admin/login`) aparecem (falhando o build se qualquer outro bloco inline surgir — inclusive garantindo que `/projetos` e `/projetos/stub-slug` emitam **zero** `<style>` inline no realce Shiki); (f) grava `dist/server/csp-hashes.json` por perfil (`publicHome`, `publicStatic`, `admin`). Em `production`, `cspBuilder.ts` carrega `dist/server/csp-hashes.json` em RAM e falha rápido (*fail-closed*) caso o arquivo falte ou esteja corrompido.

| Perfil de rota | Hashes aplicados (`csp-hashes.json`) | Diretivas CSP (`Content-Security-Policy`) | Cache CloudFront | Status | Origem |
|----------------|--------------------------------------|-------------------------------------------|------------------|--------|--------|
| **Público com Turnstile (`/`)** | `scriptHashes` (`THEME_INIT_SCRIPT` + bootstrap `<astro-island>` de `ContactFormIsland`) + `styleHashes` (`<style>` do `astro-island`) | `default-src 'self'; script-src 'self' <scriptHashes> https://challenges.cloudflare.com; style-src 'self' <styleHashes>; style-src-elem 'self' <styleHashes>; style-src-attr 'unsafe-inline'; font-src 'self'; img-src 'self' https://media.<dominio>; connect-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` | 100% cacheável (`s-maxage=60, swr=180`) | Confirmado | [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| **Público sem Turnstile (`/projetos`, `/projetos/:slug`, `404`)** | Apenas `scriptHashes` de `THEME_INIT_SCRIPT` (**zero ilhas React** + `inlineStylesheets: 'never'` → zero `<style>` inline e zero scripts de ilha) | `default-src 'self'; script-src 'self' <themeHash>; style-src 'self'; style-src-elem 'self'; style-src-attr 'none'; font-src 'self'; img-src 'self' https://media.<dominio>; connect-src 'self'; frame-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` | 100% cacheável (exceto `404`: `no-store`) | Confirmado | [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| **Administrativo (`/admin/**`)** | `scriptHashes` (`THEME_INIT_SCRIPT` + bootstrap `<astro-island>`) + `styleHashes` (`<style>` do `astro-island`) | `default-src 'self'; script-src 'self' <scriptHashes>; style-src 'self' <styleHashes>; style-src-elem 'self' <styleHashes>; style-src-attr 'none'; font-src 'self'; img-src 'self' https://media.<dominio> https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com blob:; connect-src 'self' https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com; frame-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` | `Cache-Control: no-store` | Confirmado | [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |

- **Justificativa de `style-src-attr`:** `style-src-attr 'unsafe-inline'` existe **exclusivamente em `/`** porque o script `challenges.cloudflare.com/turnstile/v0/api.js` pode aplicar atributos `style="..."` ao container/iframe do widget Turnstile; `style-src-elem` continua 100% estrito em todas as rotas. Nos demais caminhos (`/projetos`, `/projetos/:slug`, `/admin/**`), `style-src-attr 'none'` bloqueia qualquer estilo inline (fontes em `/_astro/*.woff2`, CSS externo via `inlineStylesheets: 'never'`, `shiki/core` emitindo classes `.tok-*` via `codeToTokens`/HAST sem `style=""`, e `<progress value={pct} max={100}>` nativo no upload admin).

---

### Design da interface (UI), Acessibilidade e SEO

O sistema visual completo (paleta Light/Dark, prova WCAG 2.1 AA, tipografia self-hosted, estados dos componentes base, acessibilidade e SEO) vive em **[[DESIGN]]** (`doc/vault/design/DESIGN.md`).

#### Componentes de interface e estados

| Componente | Estados | Comportamento | Status | Origem |
|------------|---------|---------------|--------|--------|
| `Header` + `ThemeToggle` | `default`, `hover`, `focus`, `pressed`, menu mobile `open`/`closed`, tema `light`/`dark` | Navegação global sticky com skip-link; `THEME_INIT_SCRIPT` evita FOUC e alternador persiste em `localStorage` (`portfolio:theme`) com `aria-pressed` e alvo `>= 44×44px` | Confirmado | [[DESIGN#5.0 Estados e Tokens dos Componentes Base]], [[DESIGN#5.1 Navegação Global e Cabeçalho]] |
| `Hero` / `AboutSection` / `SkillsSection` | `default`, CV `present`/`absent` | Tipografia forte sem foto obrigatória; botão **Baixar CV** oculto quando `cv === null` (`RB-03`); 3 colunas de habilidades com badges neutros uniformes | Confirmado | [[DESIGN#5.2 Seção Hero — Tipografia Forte e Direta]], [[DESIGN#5.3 Sobre / Trajetória e Habilidades / Competências]] |
| `ProjectCard` + `AreaFilter` + `EmptyState` | `default`, `hover`, `focus`, filtro `active` (`aria-current="page"`)/`inactive`, `empty` | Capa `16:9` com `width`/`height` explícitos e `alt` obrigatório; filtros via `?area=` com fallback seguro para `Todas`; estado vazio oferece ação de recuperação | Confirmado | [[DESIGN#5.4 Cards de Projeto, Badges Neutros, Filtros e Estados Vazios]] |
| `CaseStudyView` + `GalleryLightbox` | `default`, links NDA `present`/`absent`, lightbox `closed`/`open` (navegação `prev`/`next`) | Reutilizado em `/projetos/:slug` e `/admin/projetos/:id/preview`; HTML sanitizado `.prose-tech` + Shiki `.tok-*`; lightbox em `<dialog>` nativo (`showModal()`, `Escape`, setas, foco devolvido, 0 KB React) | Confirmado | [[DESIGN#5.5 Página de Estudo de Caso e Lightbox Acessível]] |
| `ContactFormIsland` | `idle`, `dirty`, `submitting` (`aria-busy`), `validation-error` (`aria-invalid`), `rate-limited`, `turnstile-error`, `success` | Única ilha React pública (`client:visible` em `/`), validação por campo vinculada via `aria-describedby`, widget Turnstile sincronizado ao tema, aviso LGPD explícito e prevenção de duplo clique | Confirmado | [[DESIGN#5.6 Seção de Contato e Formulário]], [[03-arquitetura#Stack tecnológica consolidada]] |
| `AdminLoginIsland` / `AdminRecoveryIsland` | `idle`, `submitting`, `auth-error` (genérico), `locked` (`429` c/ contagem), `recovery-sent` (genérico), `reset-success` | Montados em `AdminLayout.astro` (casca mínima `noindex` sem abas); feedback acessível via `role="alert"` / `role="status"` sem revelar existência de conta | Confirmado | [[DESIGN#5.7 Painel Administrativo (/admin)]], [[02-especificacao#Critérios de aceite por RF]] |
| `AdminAppIsland` (`Projects`, `Editor`, `Cv`, `Inbox`, `Backup`) + `ConfirmDialog` | `loading`, `ready`, `empty`, `dirty` (`EX-12`), `uploading` (`<progress>` via `XMLHttpRequest`), `saving`, `validation-error`, `slug-conflict` (`409` com sugestão), `session-expired` (`401` preservando rascunho `EX-02`), `email-failed-warning`, modal `open`/`closed` | Ilha única shell em `/admin` (`client:load`); tabela desktop → cards empilhados em mobile (`>= 360px`); guarda `EX-12` na troca de abas e `beforeunload`; backup via `adminApiClient.ts` (`fetch` + `Blob`) interceptando `401`; exclusões exigem `ConfirmDialog` (`<dialog role="alertdialog">`, foco inicial em "Cancelar") | Confirmado | [[DESIGN#5.7 Painel Administrativo (/admin)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |

- **Acessibilidade (alinhada à Fase 3 e [[DESIGN#6. Acessibilidade]]):** 100% dos pares de cor Light/Dark e estados hover verificados `>= 4,5:1` / `>= 3,0:1` (WCAG 2.1 AA), landmarks HTML5, `focus-visible` com `scroll-padding-top`, `<dialog>` nativo para trap de foco/`Escape`, `aria-live` para feedback dinâmico, alvos `>= 44×44px` e respeito global a `prefers-reduced-motion`.
- **SEO e serialização segura de JSON-LD (alinhados à Fase 3 e [[DESIGN#7. SEO]]):**
  - Hierarquia única `h1`–`h6` por rota, HTML semântico (`lang="pt-BR"`), `alt` descritivo obrigatório em mídias publicadas (`RB-07`), dimensões explícitas anti-CLS (`CLS <= 0,1`), `fetchpriority="high"` na capa LCP e `loading="lazy"` na galeria.
  - Metadados por rota via contrato `SeoMetadata` em `PublicLayout.astro`: `/` (canônica `<PUBLIC_SITE_URL>/` + JSON-LD `Person`), `/projetos` (canônica fixa `<PUBLIC_SITE_URL>/projetos` mesmo com `?area=`), `/projetos/:slug` (canônica `<PUBLIC_SITE_URL>/projetos/<slug>`, OG/Twitter com `coverImage.url`, JSON-LD `CreativeWork` + `BreadcrumbList`), `404` e `/admin/**` (`X-Robots-Tag: noindex, nofollow` + `<meta name="robots" content="noindex, nofollow">`).
  - **Segurança em JSON-LD (`src/presentation/http/jsonLd.ts`):** toda serialização em `<script type="application/ld+json">` usa obrigatoriamente `serializeJsonLd(data)` executando `JSON.stringify(data).replace(/</g, '\\u003c')` (escapando `<` para `\u003c`, além de `\u2028`/`\u2029`), impedindo quebra `</script>` / injeção XSS (`EX-05`) em dados controlados como `Project.title`/`summary`, já que blocos `application/ld+json` são ignorados pelo scanner de hashes CSP.

#### Mapa de interatividade pública vs. administrativa (Zero JS desnecessário)

| Superfície | Tecnologia de interatividade | Diretiva / carregamento | Motivo | Status | Origem |
|------------|------------------------------|-------------------------|--------|--------|--------|
| Alternador de tema (`RF-09`) | `THEME_INIT_SCRIPT` inline (`< 15` linhas, hash SHA-256) + `<script>` Astro compilado em `/_astro/*.js` | Imediato / deferred | Zero FOUC e zero runtime React | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[DESIGN#1. Direção Estética e Princípios]] |
| Menu mobile e botão "Copiar e-mail" (`RF-07`) | `<script>` Astro nativo compilado em `/_astro/*.js` | Deferred | Menos de 1 KB de JS nativo com `aria-live="polite"` | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[DESIGN#5.6 Seção de Contato e Formulário]] |
| Lightbox da galeria em `/projetos/:slug` (`RF-05`) | Elemento HTML5 `<dialog>` nativo + `<script>` Astro (`showModal()`, setas, `Escape`, foco devolvido) | Deferred | Trap de foco e `Escape` nativos do navegador com **0 KB de React** nas páginas de estudo de caso | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[DESIGN#5.5 Página de Estudo de Caso e Lightbox Acessível]] |
| Formulário de contato em `/` (`RF-08`) | `ContactFormIsland.tsx` (React island) | `client:visible` | Validação acessível por campo, estado anti-duplo-clique, integração Turnstile sincronizada ao tema — carregado apenas quando o visitante rola até Contato | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Stack tecnológica consolidada]] |
| Painel `/admin` (`RF-11`–`RF-14`) | Ilha única shell `AdminAppIsland.tsx` (barra de abas + contador `Mensagens (N)` + botão `Sair` + views Projetos/Editor/CV/Mensagens/Backup) | `client:load` | Coordena estado de alterações não salvas (`EX-12`) tanto em `beforeunload` quanto na troca de abas internas, evita múltiplos fetches paralelos, preserva rascunho em `401 SESSION_EXPIRED` (`EX-02`), mantém `blob:` local em edições longas e dispara exportação de backup via `adminApiClient.ts` (`fetch` + `Blob`) interceptando `401` graciosamente | Confirmado | [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| Entrada administrativa (`/admin/login`, `/admin/recuperar`) (`RF-10`) | `AdminLoginIsland.tsx` e `AdminRecoveryIsland.tsx` dentro de `AdminLayout.astro` (casca mínima sem barra de abas nem botão `Sair`) | `client:load` | Fluxos dedicados de login, lockout e recuperação de senha com feedback acessível | Confirmado | [[02-especificacao#Critérios de aceite por RF]] |

---

### Tipos de Domínio e Catálogo de Erros (`src/domain/`)

#### Entidades e tipos principais (`Status: Confirmado` · `Origem:` [[01-requisitos#Regras de negócio (RB)]], [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Modelagem de dados (Amazon DynamoDB — Single-Table Design)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]])

```ts
export type ProjectArea = 'fullstack' | 'dados' | 'rpa';
export type ProjectStatus = 'draft' | 'published';
export type UploadPurpose = 'cover' | 'gallery' | 'cv';
export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';
export type EmailDeliveryStatus = 'pending' | 'sent' | 'failed';

export interface NormalizedClientIp {
  readonly rawIp: string;           // IPv4 ou IPv6 completo canônico sem porta (enviado ao Turnstile siteverify)
  readonly rateLimitKeyIp: string;  // IPv4 ou prefixo IPv6 /64 canônico sem porta (usado apenas em HMAC de rate limit/lockout)
}

export interface ImageAsset {
  readonly key: string;        // Chave no bucket portfolio-media (projects/<id>/<uuid>.<ext>)
  readonly url: string;        // URL pública https://media.<dominio>/<key>
  readonly alt: string;        // 0..200 chars em draft (EX-07/Cenário 11.3); 3..200 obrigatório em published (RB-07)
  readonly mimeType: AllowedImageMime;
  readonly sizeBytes: number;  // <= 2_097_152 (2 MB)
}

export type ProjectMediaInput =
  | { readonly kind: 'existing'; readonly key: string; readonly alt: string }
  | { readonly kind: 'staged'; readonly uploadId: string; readonly alt: string };

export interface ProjectSummary {
  // Espelha exatamente a projeção INCLUDE do GSI1 (sem textos longos nem gallery)
  readonly id: string;               // ULID
  readonly slug: string;             // ^[a-z0-9]+(?:-[a-z0-9]+)*$ (2..80 chars)
  readonly title: string;            // 1..140 chars
  readonly summary: string;          // 0..320 chars (obrigatório em published)
  readonly areas: readonly ProjectArea[]; // >= 1 em published (RB-04)
  readonly tags: readonly string[];  // 0..15 tags (cada 1..40 chars; >= 1 em published)
  readonly coverImage?: ImageAsset;  // Obrigatório em published (RB-07, Cenário 11.4)
  readonly projectDate?: string;     // YYYY-MM opcional (PQ-10)
  readonly featured: boolean;
  readonly status: ProjectStatus;
  readonly publishedAt?: string;     // ISO-8601 UTC (definido na 1ª publicação e preservado)
  readonly updatedAt: string;        // ISO-8601 UTC
}

export interface Project extends ProjectSummary {
  readonly contextProblem: string;   // Markdown estruturado (<= 20_000 chars)
  readonly solution: string;         // Markdown estruturado (<= 30_000 chars)
  readonly resultsMetrics: string;   // Markdown estruturado (<= 15_000 chars)
  readonly gallery: readonly ImageAsset[]; // Máximo 5 itens (PQ-10, EX-06)
  readonly repoUrl?: string;         // https:// opcional (NDA — RB-11)
  readonly demoUrl?: string;         // https:// opcional (NDA — RB-11)
  readonly createdAt: string;        // ISO-8601 UTC
}

export interface RenderedCaseStudyHtml {
  readonly contextProblemHtml: string;
  readonly solutionHtml: string;
  readonly resultsMetricsHtml: string;
}

export interface CvRecord {
  readonly key: string;              // cv/<uuid>.pdf
  readonly url: string;              // https://media.<dominio>/cv/<uuid>.pdf
  readonly fileName: string;         // Nome sanitizado (fallback 'curriculo.pdf')
  readonly sizeBytes: number;        // <= 5_242_880 (5 MB)
  readonly updatedAt: string;        // ISO-8601 UTC
}

export interface ContactMessage {
  readonly id: string;               // ULID
  readonly name: string;             // 2..120 chars (texto puro)
  readonly email: string;            // e-mail válido <= 254 chars
  readonly message: string;          // 10..4_000 chars (texto puro escapado na exibição)
  readonly read: boolean;
  readonly emailDeliveryStatus: EmailDeliveryStatus; // Inicia 'pending' antes do Resend -> 'sent' | 'failed'
  readonly emailDeliveryError?: string; // Resumo seguro sem segredos
  readonly createdAt: string;        // ISO-8601 UTC
  readonly expiresAt: number;        // Epoch seconds (+365 dias — LGPD RNF-09)
}

export interface StagedUpload {
  readonly uploadId: string;         // UUIDv4 estrito
  readonly purpose: 'cover' | 'gallery';
  readonly stagingKey: string;       // verified/<uploadId>.<ext> em portfolio-staging
  readonly mimeType: AllowedImageMime;
  readonly sizeBytes: number;
  readonly createdAt: string;
  readonly expiresAt: number;        // Epoch seconds (+24h)
}

export interface OwnerCredential {
  readonly email: string;
  readonly passwordHash: string;     // scrypt hex
  readonly passwordSalt: string;     // salt aleatório hex
  readonly updatedAt: string;        // ISO-8601 UTC
}

export interface AdminSession {
  readonly tokenHash: string;        // SHA-256 hex do cookie opaco
  readonly createdAt: string;
  readonly lastActivityAt: string;
  readonly absoluteExpiresAt: number; // Epoch seconds (+24h)
  readonly idleExpiresAt: number;     // Epoch seconds (min(now + 2h, absoluteExpiresAt))
  readonly expiresAt: number;         // Igual a absoluteExpiresAt (TTL DynamoDB)
}

export interface RecoveryToken {
  readonly tokenHash: string;        // SHA-256 hex do token opaco de uso único
  readonly used: boolean;
  readonly createdAt: string;
  readonly expiresAt: number;        // Epoch seconds (+30 min)
}

export interface RateLimitState {
  readonly count: number;
  readonly windowResetAt: number;    // Epoch seconds
  readonly lockedUntil?: number;     // Epoch seconds (lockout de login)
  readonly expiresAt: number;        // Epoch seconds (TTL DynamoDB)
}

export interface BackupPayloadV1 {
  readonly schemaVersion: '1.0';
  readonly exportedAt: string;
  readonly lgpdNotice: string;
  readonly projects: readonly (Project & {
    readonly mediaManifest: readonly { readonly role: 'cover' | 'gallery'; readonly key: string; readonly url: string; readonly alt: string; readonly sizeBytes: number }[];
  })[];
  readonly messages: readonly Omit<ContactMessage, 'expiresAt'>[];
}

export interface SeoMetadata {
  readonly title: string;
  readonly description: string;
  readonly canonicalUrl?: string;    // Omitido em 404 e /admin/**
  readonly ogImageUrl?: string;
  readonly ogType: 'website' | 'article';
  readonly noindex?: boolean;        // true em 404 e /admin/**
  readonly jsonLd?: readonly Record<string, unknown>[]; // Serializado via serializeJsonLd (< -> \u003c)
}

export interface ConfirmedCvResult {
  readonly kind: 'cv';
  readonly cv: CvRecord;
}

export interface ConfirmedProjectMediaResult {
  readonly kind: 'project-media';
  readonly uploadId: string;
  readonly purpose: 'cover' | 'gallery';
  readonly previewUrl: string;       // Presigned GET curta (15 min) em portfolio-staging/verified/
  readonly mimeType: AllowedImageMime;
  readonly sizeBytes: number;
}

export interface AdminAuthMeResponse {
  readonly authenticated: true;
  readonly email: string;
  readonly sessionExpiresAt: string; // ISO-8601 (menor entre idleExpiresAt e absoluteExpiresAt)
}
```

#### Conteúdo estático tipado (`src/domain/content/profileContent.ts`)

> **Status:** `Confirmado` · **Origem:** [[00-perguntas-em-aberto#^pq-01|PQ-01]], [[01-requisitos#Requisitos Funcionais (RF)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]].

Conforme [[00-perguntas-em-aberto#^pq-01|PQ-01]] (textos de Hero, Sobre/Trajetória, Habilidades e links diretos de contato mantidos no projeto no MVP), o módulo `profileContent.ts` centraliza em objeto imutável tipado (`StaticProfileContent`): nome/marca, posicionamento, proposta de valor da Hero, bio e marcos da trajetória (`Sobre`), os 3 grupos fixos de competências (`Full-Stack`, `Ciência de Dados`, `RPA`) e os 3 canais diretos (`LinkedIn`, `GitHub`, `E-mail`, sem WhatsApp).

#### Regras puras críticas de domínio (`src/domain/`)

| Módulo | Função / Contrato | Comportamento garantido | Status | Origem |
|--------|-------------------|-------------------------|--------|--------|
| `project/slug.ts` | `normalizeSlug(raw)`, `generateUniqueSuggestion(baseSlug, suffix)` | Normaliza Unicode NFD, remove diacríticos, converte para `[a-z0-9-]`, colapsa hífens, trunca em 80 chars; se o título de um rascunho resultar em string vazia ou `< 2` chars (ex.: apenas símbolos), aplica fallback determinístico `'projeto'` (com desambiguação automática na criação); em conflito `409`, trunca `baseSlug` para `80 - suffix.length` antes de anexar `-2`, `-3`... garantindo `suggestedSlug.length <= 80` | Confirmado | [[01-requisitos#Regras de negócio (RB)]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `project/projectRules.ts` | `validateProjectForSave(input, current?)`, `computePublishedGsi1Sk(project)`, `selectHomeProjects(published)`, `filterProjectsByArea(published, area)` | Valida `draft` (somente `title` obrigatório; aceita `alt` vazio `0..200` conforme `EX-07`/`Cenário 11.3`) vs `published` (todos os campos essenciais + capa com `alt` `3..200` + todas as imagens da galeria com `alt` `3..200` + `>= 1` área + bloqueio de remoção de capa sem substituição); aplica limite `gallery.length <= 5` e rejeita `uploadId` ou chave `existing` duplicados no mesmo payload (inclusive entre `coverImage` e `gallery`); calcula `GSI1SK = <effectiveMonth>#<publishedAtIso>#<id>` onde `effectiveMonth = projectDate ?? publishedAtIso.slice(0, 7)`; na Home retorna de 1 a 3 destacados sem completar com não destacados (fallback para até 3 mais recentes apenas com 0 destacados) | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[03-arquitetura#Modelagem de dados (Amazon DynamoDB — Single-Table Design)]] |
| `content/markdown.ts` | `renderSafeCaseStudyMarkdown(markdown): Promise<string>`, `renderCaseStudySections(project): Promise<RenderedCaseStudyHtml>` | Converte Markdown para HTML, aplica realce via `shiki/core` com **`createJavaScriptRegexEngine()`** (eliminando WASM Oniguruma) e gramáticas enxutas (`ts/tsx/js/python/sql/bash/json/yaml/html/css`), gerando classes `.tok-*` via **`codeToTokens` / transformer HAST customizado** (**não** usando `createCssVariablesTheme`, que ainda emite `style="color:var(...)"`), e sanitiza o HTML final por allowlist estrita bloqueando `<script>`, `<iframe>`, `on*`, `javascript:`, `data:` e atributos `style`; força `rel="noopener noreferrer"` em links externos | Confirmado | [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[03-arquitetura#Stack tecnológica consolidada]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `upload/magicBytes.ts` | `detectVerifiedMedia(prefixBytes, purpose)` | Inspeciona `Uint8Array` (até 4096 bytes): valida assinaturas reais de `JPEG` (`FF D8 FF`), `PNG` (`89 50 4E 47 0D 0A 1A 0A`), `WebP` (`RIFF....WEBP`), `AVIF` (box `ftyp` verificando **major brand e compatible brands** para `avif`/`avis`, cobrindo encoders que gravam major brand `mif1`) para `cover\|gallery`, e `%PDF-` para `cv`; rejeita SVG (`<svg`/`<?xml`), payloads vazios e MIME divergente | Confirmado | [[00-perguntas-em-aberto#^pq-11\|PQ-11]], [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `security/ipNormalizer.ts` | `parseViewerAddress(header): NormalizedClientIp \| null` | Extrai `{ rawIp, rateLimitKeyIp }` sem porta efêmera de `CloudFront-Viewer-Address`: em IPv4, `rawIp = rateLimitKeyIp = IPv4`; em IPv6 (`[IPv6]:porta` ou `IPv6:porta`), expande `::` em 8 hextetos devolvendo `rawIp` (endereço completo canônico sem porta, compatível com Turnstile `siteverify`) e `rateLimitKeyIp` (prefixo `/64` canônico exclusivo para HMAC de rate limit/lockout). Retorna `null` se ausente/inválido; rotas de rate limit chamam `requireClientIp` (fail-closed em `production`, fallback `127.0.0.1` em `development`/`test`) | Confirmado | [[03-arquitetura#Modelagem de dados (Amazon DynamoDB — Single-Table Design)]], [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |

#### Catálogo fechado de erros (`src/domain/errors/appError.ts` + `src/presentation/http/errorMapper.ts`)

Todas as APIs (`/api/*` e `/admin/api/*`) respondem falhas em envelope JSON único `{ error: { code, message, fieldErrors?, details? } }` *(evolução padronizada a sincronizar em `03-arquitetura.md` pós-Gate)*:

| `AppErrorCode` | HTTP | Quando ocorre | Exemplo de `details` / Observação | Status | Origem |
|----------------|------|---------------|-----------------------------------|--------|--------|
| `VALIDATION_ERROR` | `422` | Schema Zod falhou, campo essencial faltando ao publicar, `alt text` vazio ao publicar, `gallery > 5`, `uploadId`/chave `existing` duplicados no mesmo payload ou remoção de capa em `published` | `fieldErrors: Record<string, string[]>` (vinculado aos campos acessíveis) | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `BAD_REQUEST` | `400` | JSON malformado, token de recuperação inválido/expirado, `uploadId` inexistente, chave `existing` alheia ao projeto ou cabeçalho de IP ausente em endpoint de rate limit em prod | Mensagem genérica segura | Confirmado | [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `UNAUTHENTICATED` | `401` | Sem cookie de sessão em `/admin/api/*` ou credenciais inválidas no login | No login, mensagem sempre genérica (`"Credenciais inválidas"`) | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `SESSION_EXPIRED` | `401` | Sessão administrativa expirada (`absolute` 24h ou `idle` 2h) em `/admin/api/*` | Permite ao `AdminAppIsland` alertar/reautenticar preservando alterações em andamento (`EX-02`) | Confirmado | [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `CSRF_FORBIDDEN` | `403` | `Origin` divergente de `PUBLIC_SITE_URL` (sem fallback), ou `Referer` ausente/divergente quando `Origin` não enviado, ou `Content-Type` inválido em mutação `/admin/api/*` ou `/api/contact` | Bloqueado antes de executar caso de uso | Confirmado | [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]] |
| `ORIGIN_FORBIDDEN` | `403` | `X-Origin-Verify` ausente ou inválido na borda `server.ts` | Resposta mínima no bootstrap HTTP | Confirmado | [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]] |
| `NOT_FOUND` | `404` | Projeto, mensagem ou CV não encontrado | Em URLs públicas, renderiza `404.astro` com `noindex` e `no-store` | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `SLUG_CONFLICT` | `409` | `TransactWriteItems` ou pré-checagem detecta `SLUG#<slug>` já ocupado por outro projeto | `details: { suggestedSlug: string }` (`EX-08`) | Confirmado | [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `PAYLOAD_TOO_LARGE` | `413` | Tamanho declarado ou real excede `2 MB` (imagem) ou `5 MB` (CV) | `details: { maxBytes: number }` (`EX-06`) | Confirmado | [[00-perguntas-em-aberto#^pq-10\|PQ-10]], [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]] |
| `UNSUPPORTED_MEDIA_TYPE` | `415` | Objeto vazio (`sizeBytes === 0`) ou magic bytes não correspondem a `JPEG/PNG/WebP/AVIF` ou `%PDF-` (inclui bloqueio de SVG) | Apaga objeto de `portfolio-staging/tmp/` imediatamente (`EX-06`) | Confirmado | [[00-perguntas-em-aberto#^pq-11\|PQ-11]], [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]] |
| `RATE_LIMITED` | `429` | Excedeu `5/h` (contato), `5 falhas/15 min` (login), `3/h` (solicitação de recuperação) ou `5/15 min` (confirmação de recuperação) | Inclui cabeçalho `Retry-After` em segundos; mensagem genérica na recuperação (`EX-03`, `EX-04`) | Confirmado | [[00-perguntas-em-aberto#^pq-11\|PQ-11]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `ANTI_SPAM_FAILED` | `422` | Verificação Cloudflare Turnstile falhou | Permite ao visitante tentar novamente sem perder texto preenchido | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `SERVICE_UNAVAILABLE` | `503` | Indisponibilidade transitória de DynamoDB, R2 ou SSM (`EX-10`) | Resposta padronizada em `pt-BR` sem expor stack trace | Confirmado | [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `INTERNAL_ERROR` | `500` | Falha inesperada não classificada | Log estruturado no CloudWatch com `requestId` sem segredos/PII | Confirmado | [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]] |

---

### Contratos de Portas (`src/application/ports/`)

> **Status:** `Confirmado` · **Origem:** [[03-arquitetura#Arquitetura em camadas (Monolito Modular)]], [[03-arquitetura#Modelagem de dados (Amazon DynamoDB — Single-Table Design)]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]].

```ts
// 1. Repositório de Projetos (Single-Table + Slug Lock transacional + GSI1 INCLUDE)
export interface ProjectRepository {
  listSummariesByStatus(status: ProjectStatus): Promise<readonly ProjectSummary[]>;
  findById(id: string): Promise<Project | null>;
  findBySlug(slug: string): Promise<Project | null>; // SLUG#<slug> -> PROJECT#<id>
  isSlugAvailable(slug: string, excludeProjectId?: string): Promise<boolean>;
  getAllFullProjectsForBackup(): Promise<readonly Project[]>; // 2x GSI1 + BatchGetItem c/ retry UnprocessedKeys
  createWithSlugLock(project: Project): Promise<void>; // TransactWriteItems (2 itens); lança SLUG_CONFLICT
  updateWithOptionalSlugRename(project: Project, previousSlug: string): Promise<void>; // TransactWriteItems (1 ou 3 itens)
  deleteWithSlugLock(id: string, slug: string): Promise<void>; // TransactWriteItems (2 itens)
}

// 2. Repositório de CV (CONFIG#CV)
export interface CvRepository {
  getCurrent(): Promise<CvRecord | null>;
  saveCurrent(record: CvRecord): Promise<void>;
  deleteCurrent(): Promise<void>;
}

// 3. Repositório da Caixa de Entrada (INBOX com loop LastEvaluatedKey + filtro expiresAt > now)
export interface MessageRepository {
  create(message: ContactMessage): Promise<void>;
  updateEmailDelivery(id: string, status: EmailDeliveryStatus, errorSummary?: string): Promise<void>; // RB-06 / EX-09
  listActiveDesc(nowEpochSec: number): Promise<readonly ContactMessage[]>; // Itera LastEvaluatedKey e filtra expiresAt > now
  findById(id: string): Promise<ContactMessage | null>;
  updateReadStatus(id: string, read: boolean): Promise<ContactMessage | null>;
  deleteById(id: string): Promise<boolean>;
}

// 4. Repositório de Autenticação, Sessões e Recuperação
export interface AuthRepository {
  getOwnerCredential(): Promise<OwnerCredential | null>;
  createSession(session: AdminSession): Promise<void>;
  findSession(tokenHash: string): Promise<AdminSession | null>;
  touchSessionIdle(tokenHash: string, lastActivityAt: string, idleExpiresAt: number): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  revokeAllSessions(): Promise<void>; // Query SESSIONS#OWNER + BatchWriteItem
  createRecoveryToken(token: RecoveryToken): Promise<void>;
  findRecoveryToken(tokenHash: string): Promise<RecoveryToken | null>; // Leitura barata GetItem (0,5 RCU) para pré-validação anti-DoS antes de scrypt/TransactWrite
  consumeRecoveryTokenAndUpdatePassword(params: {
    tokenHash: string;
    nowEpochSec: number;
    newPasswordHash: string;
    newPasswordSalt: string;
    updatedAt: string;
  }): Promise<boolean>; // TransactWriteItems atômica: used=false AND expiresAt>:now + Update AUTH#OWNER
}

// 5. Repositório de Rate Limit e Lockout (validação em código + reset pós-expiração + TTL)
export interface RateLimitRepository {
  consumeFixedWindow(params: {
    scope: 'contact' | 'recovery_ip' | 'recovery_global' | 'recovery_confirm' | 'login_global';
    key: string;
    limit: number;
    windowSec: number;
    nowEpochSec: number;
  }): Promise<{ allowed: boolean; retryAfterSec: number; currentCount: number }>;
  checkLoginLockout(ipHmac: string, nowEpochSec: number): Promise<{ locked: boolean; retryAfterSec: number }>;
  // Se janela/lockout anterior já expirou (now >= lockedUntil/windowResetAt), reinicia count=1 em vez de re-bloquear imediatamente
  recordLoginFailure(ipHmac: string, maxAttempts: number, lockDurationSec: number, nowEpochSec: number): Promise<{ locked: boolean; retryAfterSec: number }>;
  resetLoginFailures(ipHmac: string): Promise<void>;
}

// 6. Repositório de Uploads Verificados em Staging (TTL 24h)
export interface StagedUploadRepository {
  save(upload: StagedUpload): Promise<void>;
  findActiveById(uploadId: string, nowEpochSec: number): Promise<StagedUpload | null>;
  deleteById(uploadId: string): Promise<void>;
}

// 7. Porta de Armazenamento de Mídia (Cloudflare R2: portfolio-staging e portfolio-media)
export interface MediaStoragePort {
  // Content-Length exato é assinado na URL presigned e enviado nativamente pelo navegador via XMLHttpRequest(File) (NUNCA em requiredHeaders, evitando erro de cabeçalho proibido)
  createStagingPresignedPut(params: {
    tmpKey: string;            // tmp/<uploadId>
    contentLength: number;
    expiresInSec: number;      // 300s
  }): Promise<{ uploadUrl: string; requiredHeaders: Readonly<Record<string, string>> }>;
  // Executa HeadObject primeiro; se sizeBytes === 0, retorna { sizeBytes: 0, prefix: new Uint8Array(0) } sem emitir Range (evita 416)
  headAndReadPrefixFromStaging(tmpKey: string, maxPrefixBytes: number): Promise<{ sizeBytes: number; prefix: Uint8Array } | null>;
  promoteTmpToVerifiedStaging(tmpKey: string, verifiedKey: string, contentType: string): Promise<void>;
  createStagingPresignedGet(verifiedKey: string, expiresInSec: number): Promise<string>; // 900s (15 min)
  promoteStagingToPublicMedia(params: {
    sourceBucket: 'staging';
    sourceKey: string;
    targetKey: string;         // projects/<id>/<uuid>.<ext> ou cv/<uuid>.pdf
    contentType: string;       // MetadataDirective: REPLACE
    cacheControl: string;      // public, max-age=31536000, immutable
  }): Promise<{ publicUrl: string }>;
  deleteFromStaging(keys: readonly string[]): Promise<void>;
  deleteFromPublicMedia(keys: readonly string[]): Promise<void>;
}

// 8. Portas Auxiliares (E-mail, Anti-Spam, CDN, Segredos e Sistema)
export interface EmailNotifierPort {
  sendContactNotification(params: { to: string; fromName: string; replyTo: string; message: string; receivedAt: string }): Promise<void>;
  sendRecoveryLink(params: { to: string; recoveryUrl: string; expiresInMinutes: number }): Promise<void>;
}

export interface AntiSpamVerifierPort {
  verifyTurnstileToken(token: string, rawClientIp: string): Promise<boolean>; // Recebe rawIp (IPv4/IPv6 completo sem porta nem /64)
}

export interface CacheInvalidatorPort {
  invalidateBestEffort(paths: readonly string[]): Promise<void>; // Nunca lança erro fatal para o caller
}

export interface AppSecrets {
  readonly originVerifyCurrent: string;
  readonly originVerifyPrevious?: string;
  readonly ipHmacSecret: string;
  readonly turnstileSecretKey: string;
  readonly resendApiKey: string;
  readonly ownerNotificationEmail: string;
  readonly r2AccessKeyId: string;
  readonly r2SecretAccessKey: string;
}

export interface SecretsProviderPort {
  getSecrets(): Promise<AppSecrets>; // 1 GetParameter SSM JSON + cache RAM (singleton compartilhado via Symbol.for)
}

export interface ClockPort {
  now(): Date;
  nowEpochSec(): number;
}

export interface IdGeneratorPort {
  ulid(): string;
  uuid(): string;
  randomOpaqueTokenHex(bytes?: number): string; // Default 32 bytes (256 bits)
  sha256Hex(value: string): string;
  hmacSha256Hex(value: string, secret: string): string;
}

export interface PasswordHasherPort {
  hash(plainPassword: string): Promise<{ hash: string; salt: string }>;
  verify(plainPassword: string, expectedHash: string, salt: string): Promise<boolean>;
}

export interface LoggerPort {
  info(event: string, context?: Readonly<Record<string, unknown>>): void;
  warn(event: string, context?: Readonly<Record<string, unknown>>): void;
  error(event: string, context?: Readonly<Record<string, unknown>>): void; // Aplica redação obrigatória de segredos e PII antes de serializar JSON
}
```

---

### Casos de Uso (`src/application/use-cases/`) e Orquestração de Fluxos Críticos

| Caso de Uso | Entrada | Saída | Regras críticas de orquestração | Status | Origem |
|-------------|---------|-------|----------------------------------|--------|--------|
| `GetHomeDataUseCase` | — | `{ profile, featuredProjects, totalPublished, cv }` | Consulta `GSI1 STATUS#published` + `CONFIG#CV` em paralelo; aplica `selectHomeProjects` (1–3 destacados sem completar com não destacados; fallback 3 mais recentes apenas com 0 destacados) | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Modelagem de dados (Amazon DynamoDB — Single-Table Design)]] |
| `ListPublishedProjectsUseCase` | `{ area?: string }` | `{ projects, activeArea, totalPublished }` | Valida `area` (`fullstack\|dados\|rpa`; valor inválido cai para `'all'` — `Cenário 4.5`); filtra em memória sobre `GSI1 STATUS#published` ordenado | Confirmado | [[02-especificacao#Critérios de aceite por RF]] |
| `GetPublishedProjectBySlugUseCase` | `{ slug }` | `{ project, renderedHtml: RenderedCaseStudyHtml }` ou `NOT_FOUND` | Resolve `SLUG#<slug>` → `PROJECT#<id>`; se inexistente ou `status !== 'published'`, lança `NOT_FOUND` (`RB-02`); renderiza `{ contextProblemHtml, solutionHtml, resultsMetricsHtml }` via `renderCaseStudySections` | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `GetSitemapEntriesUseCase` | — | `readonly { url, lastmod }[]` | Lista `GSI1 STATUS#published` e monta `/`, `/projetos` e `/projetos/<slug>` usando `PUBLIC_SITE_URL` | Confirmado | [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `ResolveCvDownloadUseCase` | — | `{ redirectUrl }` ou `NOT_FOUND` | Lê `CONFIG#CV`; se ausente, lança `NOT_FOUND` | Confirmado | [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `SubmitContactMessageUseCase` | `{ name, email, message, turnstileToken, website?, clientIp: NormalizedClientIp }` | `{ id, receivedAt }` | (1) Valida schema Zod; se honeypot `website` preenchido, descarta silenciosamente retornando `201` falso para bots sem gravar/enviar; (2) aplica rate limit `5/h` sobre `HMAC(clientIp.rateLimitKeyIp)`; (3) verifica Turnstile passando `clientIp.rawIp` (sem `/64`); (4) persiste `ContactMessage` em `INBOX` com `emailDeliveryStatus: 'pending'` e `expiresAt = now + 365d`; (5) tenta enviar via Resend e atualiza `messageRepository.updateEmailDelivery(id, 'sent' \| 'failed', safeSummary)` dentro de `try/catch` best-effort (se o update pós-Resend falhar transientemente, loga aviso sem PII e mantém `201`, pois a mensagem já está gravada com `'pending'` e sinalizada no `/admin` — `RB-06`, `EX-09`) | Confirmado | [[01-requisitos#Regras de negócio (RB)]], [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `LoginAdminUseCase` | `{ email, password, clientIp: NormalizedClientIp }` | `{ rawSessionToken, expiresInSec }` | (1) **Precedência estrita anti-DoS:** checa `checkLoginLockout(ipHmac)` primeiro — se bloqueado, retorna `429` **sem consumir** `RL#login#global`; (2) só para IPs não bloqueados verifica `RL#login#global` (`25/15 min`); (3) normaliza e-mail (`trim().toLowerCase()`), busca `getOwnerCredential()` (se `null` antes do bootstrap ou e-mail divergir, executa `scrypt` dummy para tempo constante) e verifica senha; falha incrementa lockout do IP (`recordLoginFailure` com reset pós-expiração) e lança `UNAUTHENTICATED` genérico; sucesso reseta lockout do IP e grava `AdminSession` (`24h`/`2h`) | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `ValidateAdminSessionUseCase` | `{ rawSessionToken }` | `{ session }` ou `SESSION_EXPIRED`/`UNAUTHENTICATED` | Calcula `SHA-256`, busca sessão, valida em código `now < absoluteExpiresAt && now < idleExpiresAt`; se válida e `now - lastActivityAt >= 300s` (debounce 5 min), renova `idleExpiresAt = min(now + 2h, absoluteExpiresAt)` | Confirmado | [[03-arquitetura#Modelagem de dados (Amazon DynamoDB — Single-Table Design)]] |
| `GetAdminMeUseCase` | `{ session }` | `AdminAuthMeResponse` | Alimenta `GET /admin/api/auth/me` (já protegido por `adminAuthGuard`): consulta `AUTH#OWNER.email` e retorna `{ authenticated: true, email, sessionExpiresAt }` sem expor hash/salt/token | Confirmado | [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `LogoutAdminUseCase` | `{ rawSessionToken?: string }` | `void` | Idempotente: se houver `rawSessionToken`, remove `SESSION#<tokenHash>` no DynamoDB; o endpoint sempre limpa o cookie `portfolio_admin_session` (`Max-Age=0`) e retorna `200`, mesmo se a sessão já estiver expirada | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `RequestPasswordRecoveryUseCase` | `{ email, clientIp: NormalizedClientIp }` | `void` (sempre `200` genérico, ou `429`) | Incrementa **incondicionalmente antes** da checagem de e-mail tanto `RL#recovery#<hmac(rateLimitKeyIp)>` (`3/h`) quanto `RL#recovery#global` (`3/h`); normaliza `email` (`trim().toLowerCase()`) e só cria token (30 min) e chama Resend se `getOwnerCredential()` existir e `email` coincidir, sem revelar resultado (`EX-03`) | Confirmado | [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `ConfirmPasswordRecoveryUseCase` | `{ rawToken, newPassword, clientIp: NormalizedClientIp }` | `void` | (1) Aplica rate limit `recovery_confirm` (`5/15 min` por `HMAC(clientIp.rateLimitKeyIp)`); (2) valida formato do token e força mínima da senha (`>= 12` chars); (3) **pré-verifica o token via leitura barata `findRecoveryToken(sha256(rawToken))` (`0,5 RCU`):** se ausente, `used === true` ou `expiresAt <= now`, lança `BAD_REQUEST` (`400`) imediatamente **sem executar `scrypt`, sem executar `TransactWriteItems` e sem revogar sessões** (protegendo os 10 WCU e CPU contra DoS); (4) gera novo `scrypt` hash/salt, executa `consumeRecoveryTokenAndUpdatePassword` (mantendo `ConditionExpression` atômica contra TOCTOU; se `false`, lança `400` sem revogar sessões) e chama `revokeAllSessions()` | Confirmado | [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `ListAdminProjectsUseCase` | — | `readonly ProjectSummary[]` | Consulta `listSummariesByStatus('published')` e `listSummariesByStatus('draft')` em paralelo no `GSI1` e retorna lista unificada ordenada por `updatedAt DESC` para `GET /admin/api/projects` | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `GetAdminProjectUseCase` | `{ id, renderHtml?: boolean }` | `{ project, renderedHtml?: RenderedCaseStudyHtml }` ou `NOT_FOUND` | Busca `findById(id)` (aceita `draft` e `published`); alimenta tanto o editor (`GET /admin/api/projects/:id`) quanto a pré-visualização autenticada (`GET /admin/projetos/:id/preview` com `renderHtml: true`, renderizando via `renderCaseStudySections` no componente compartilhado `CaseStudyView.astro`) | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `PresignUploadUseCase` | `{ purpose, contentLength }` | `{ uploadId, uploadUrl, requiredHeaders, expiresInSec }` | Valida limite (`1..2_097_152` bytes imagem, `1..5_242_880` bytes CV — `413` se exceder, `422` se `<= 0`) e gera Presigned PUT em `portfolio-staging/tmp/<uploadId>` com `Content-Length` exato assinado na URL (gerenciado pelo navegador via `XMLHttpRequest` + `File.size`, fora de `requiredHeaders`) | Confirmado | [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `ConfirmUploadUseCase` | `{ uploadId (UUIDv4), purpose, originalFileName? }` | `ConfirmedCvResult \| ConfirmedProjectMediaResult` | Chama `headAndReadPrefixFromStaging(tmp/<uploadId>, 4096)`: se ausente retorna `400`; se `sizeBytes === 0` ou magic bytes inválidos (`detectVerifiedMedia`), apaga `tmp/` e retorna `415`; se exceder limite, apaga `tmp/` e retorna `413`. **Se `cv`:** lê `previousCv = await cvRepository.getCurrent()`, promove para `portfolio-media/cv/<uuid>.pdf` (`MetadataDirective: REPLACE`, `application/pdf`), sanitiza `originalFileName` (fallback `'curriculo.pdf'`), grava `CONFIG#CV` (rollback `deleteFromPublicMedia` se DynamoDB falhar), remove `previousCv.key` + `tmp/` em best-effort com log de aviso e invalida `['/']`. **Se `cover\|gallery`:** move para `portfolio-staging/verified/<uploadId>.<ext>`, grava `STAGED_UPLOAD` (TTL 24h), apaga `tmp/` e devolve `ConfirmedProjectMediaResult` (`previewUrl` 15 min) | Confirmado | [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `CreateProjectUseCase` / `UpdateProjectUseCase` | Campos do projeto + `coverImage?: ProjectMediaInput \| null` + `gallery?: readonly ProjectMediaInput[]` | `{ project }` | Em `UpdateProjectUseCase` (`PATCH`), suporta atualização parcial preservando campos `undefined` de `current` (especialmente `coverImage` e `gallery`, enquanto `coverImage: null` representa remoção explícita — viabilizando troca rápida de status `draft`↔`published` em mobile `Cenário 11.5`). (1) Valida regras `draft` (`alt` `0..200`, apenas `title` obrigatório; na criação de rascunho com `slug` omitido, normaliza `title` com fallback `'projeto'` e desambigua automaticamente `-2`, `-3`...; se `slug` informado explicitamente e ocupado, lança `409 SLUG_CONFLICT` com `suggestedSlug`) vs `published` (campos essenciais + capa + `alt` `3..200` + `gallery <= 5` + bloqueio de remoção de capa sem substituição); (2) rejeita `uploadId` ou chave `existing` duplicados dentro do mesmo payload (`422`, inclusive entre `coverImage` e `gallery`), valida que toda mídia `kind: 'existing'` pertence estritamente ao projeto atual (`400 BAD_REQUEST` caso contrário) e que toda mídia `kind: 'staged'` existe e está ativa via `stagedUploadRepository.findActiveById(uploadId, now)` com `purpose ∈ {'cover', 'gallery'}`; (3) dentro de um **único bloco `try/catch` de rollback compensatório** cobrindo tanto o loop de promoção `staged` → `portfolio-media/projects/<id>/<uuid>.<ext>` (rastreando `promotedKeys[]` a cada iteração) quanto o passo (4) `TransactWriteItems` no DynamoDB, qualquer falha parcial no R2 ou no DynamoDB (`409`/`503`) executa `deleteFromPublicMedia(promotedKeys)` mantendo `STAGED_UPLOAD` intacto para retentativa; (5) após sucesso no DynamoDB, remove mídias substituídas por diff em `portfolio-media` e itens em `portfolio-staging/verified/` + `STAGED_UPLOAD` em best-effort com log e dispara `invalidateBestEffort(['/', '/projetos*', '/sitemap.xml'])` sempre que `previous?.status === 'published' \|\| next.status === 'published'` (cobrindo publicação, edição e ocultação do Cenário 11.5) | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `DeleteProjectUseCase` | `{ id }` | `void` | Busca projeto, executa `deleteWithSlugLock`, apaga todas as chaves (`coverImage` + `gallery`) em `portfolio-media` em best-effort com log em caso de falha transitória (`RB-10`, sem retornar falso `503` após exclusão no banco) e invalida `['/', '/projetos*', '/sitemap.xml']` se `project.status === 'published'` | Confirmado | [[01-requisitos#Regras de negócio (RB)]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `GetAdminCvUseCase` / `DeleteCvUseCase` | — | `CvRecord \| null` / `void` | `Get` retorna metadados do CV vigente; `Delete` é idempotente (`204 No Content` se já ausente): apaga `CONFIG#CV`, remove objeto em `portfolio-media` em best-effort com log e invalida `['/']` | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `ListInboxMessagesUseCase` / `ToggleMessageReadUseCase` / `DeleteInboxMessageUseCase` | `{ id?, read? }` | Lista ativa / mensagem / `void` | `List` retorna mensagens com `expiresAt > now` (loop `LastEvaluatedKey`) ordenadas mais recente primeiro; `Toggle` atualiza `read`; `Delete` remove definitivamente (`RF-13`, `RNF-09`) | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |
| `ExportBackupUseCase` | — | `BackupPayloadV1` | Executa `getAllFullProjectsForBackup()` (`GSI1` + `BatchGetItem` com loop `UnprocessedKeys`) e `listActiveDesc(now)` em paralelo; monta JSON v1.0 com `mediaManifest` e `lgpdNotice` (válido inclusive com 0 registros) | Confirmado | [[02-especificacao#Critérios de aceite por RF]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |

---

### Pipeline de Middlewares HTTP (`src/middleware.ts`)

Executado em ordem determinística para toda requisição que passa pelo `server.ts` até o Astro:

| Ordem | Middleware | Escopo | Comportamento | Status | Origem |
|-------|------------|--------|---------------|--------|--------|
| 1 | `requestContext` | Todas as rotas | Gera `requestId` (UUID) e tenta extrair `clientIp?: NormalizedClientIp` via `parseViewerAddress(CloudFront-Viewer-Address)` **sem falhar em rotas públicas** (onde o Default Behavior `*` do CloudFront não encaminha `CloudFront-Viewer-Address`). Os endpoints dependentes de IP (`POST /api/contact`, `POST /admin/api/auth/login`, `POST /admin/api/auth/recovery/request`, `POST /admin/api/auth/recovery/confirm` — todos sob `/api/*` e `/admin/*`, onde o CloudFront garante o cabeçalho) chamam `requireClientIp(context.locals)` (fail-closed `400 BAD_REQUEST` em `production` se ausente; fallback `127.0.0.1` em `development`/`test`) | Confirmado | [[03-arquitetura#Behaviors e políticas obrigatórias do Amazon CloudFront]], [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| 2 | `securityHeaders` + `errorMapper` | Todas as rotas | Envolve `await next()` em `try/catch` convertendo qualquer `AppError` ou exceção não tratada via `errorMapper.ts` (envelope JSON em `/api/*` e `/admin/api/*`; resposta segura em SSR) **antes** de aplicar cabeçalhos, garantindo que inclusive respostas `4xx`/`5xx` recebam `Content-Security-Policy` (carregado de `csp-hashes.json` + `env.R2_ACCOUNT_ID`), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` e, em `/admin/**`, `/api/**` ou erros `4xx`/`5xx`, `Cache-Control: no-store` e `X-Robots-Tag: noindex, nofollow` | Confirmado | [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]], [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| 3 | `csrfGuard` | Mutações (`POST/PATCH/PUT/DELETE`) em `/admin/api/*` e `POST /api/contact` | **Regra estrita sem fallback indevido:** se o cabeçalho `Origin` estiver presente, valida **exclusivamente** `new URL(origin).origin === allowedOrigin` (rejeitando `403 CSRF_FORBIDDEN` imediatamente em divergência ou URL malformada, sem consultar `Referer`); somente quando `Origin` estiver ausente exige `Referer` com `new URL(referer).origin === allowedOrigin` (onde `allowedOrigin = new URL(PUBLIC_SITE_URL).origin`). Também exige `Content-Type` iniciando com `application/json` (o wrapper `adminApiClient.ts` envia esse cabeçalho inclusive em `DELETE` e `POST /admin/api/auth/logout`, proibindo `<form method="POST">` no botão Sair) | Confirmado | [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| 4 | `adminAuthGuard` | `/admin` e `/admin/**` | Permite exceções explícitas sem exigir sessão ativa: `GET /admin/login`, `GET /admin/recuperar`, `POST /admin/api/auth/login`, `POST /admin/api/auth/logout` (idempotente sob `csrfGuard`: sempre limpa o cookie), `POST /admin/api/auth/recovery/request`, `POST /admin/api/auth/recovery/confirm`. Nas demais: valida cookie `portfolio_admin_session` via `ValidateAdminSessionUseCase`; se inválido/expirado em página SSR (`/admin`, `/admin/projetos/:id/preview`), redireciona `302` com `Location: /admin/login` relativo (ou resolvido sobre `PUBLIC_SITE_URL`, nunca sobre `request.url` que apontaria para `127.0.0.1:8080`/Lambda URL); se em `/admin/api/*`, retorna `401 JSON` (`UNAUTHENTICATED` ou `SESSION_EXPIRED`) | Confirmado | [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[03-arquitetura#Contratos de API (HTTP + JSON) e estratégia de cache/SEO]] |

---

### Design de segurança (contratos e fronteiras)

> **Status:** `Confirmado` · **Origem:** [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]].

- **Validação de entrada por contrato:** todas as bordas externas (`/api/*`, `/admin/api/*`, query `?area=`, env vars e payloads SSM) são validadas por schemas Zod em `domain/*` / `env.ts`; arquivos passam por `HeadObject` + `detectVerifiedMedia` (magic bytes reais, proibindo SVG e vazios) e HTML de Markdown passa por sanitizador allowlist estrita + `serializeJsonLd` (`<` → `\u003c`).
- **Autorização e bordas explícitas:** `server.ts` impõe `X-Origin-Verify` (SHA-256 + `timingSafeEqual`) em 100% das rotas/estáticos (exceto `/healthz` estritamente loopback sem headers de proxy); `csrfGuard` impõe `Origin`-first + `application/json`; `adminAuthGuard` protege todas as rotas `/admin/**` (exceto login/recuperação/logout); `UpdateProjectUseCase` valida pertencimento estrito das chaves `existing` ao projeto editado.
- **Tratamento seguro de erros:** `errorMapper.ts` captura toda falha dentro de `securityHeaders`, devolvendo exclusivamente mensagens controladas em `pt-BR` do catálogo `AppErrorCode` (nunca stack traces, consultas DynamoDB, nomes de buckets internos ou mensagens cruas de SDK); `emailDeliveryError` grava apenas código/resumo sanitizado (`<= 120` chars).
- **Isolamento e mascaramento em logs (`src/infrastructure/logging/logger.ts`):** emite JSON estruturado contendo apenas `timestamp`, `level`, `event`, `requestId` e metadados operacionais não sensíveis (`route`, `statusCode`, `errorCode`, `durationMs`). **Lista de redação obrigatória (jamais logar nem retornar):** cabeçalhos `Cookie`, `Set-Cookie`, `Authorization`, `X-Origin-Verify`; campos `password`, `newPassword`, `passwordHash`, `passwordSalt`, `rawSessionToken`, `rawToken`, `turnstileToken`; todo objeto `AppSecrets`; `rawIp` (logar no máximo prefixo de `HMAC` quando necessário para diagnóstico); e PII de contato (`name`, `email`, `message` de `ContactMessage`).

---

### Rastreamento (Módulos → Fase 3 e Requisitos)

| Módulo / Artefato | Decisões da Fase 3 (`03-arquitetura`) | Requisitos cobertos (`01-requisitos` / `02-especificacao`) | Status | Origem |
|-------------------|---------------------------------------|------------------------------------------------------------|--------|--------|
| `server/server.ts` + `middleware.ts` + `presentation/http/*` | Topologia Lambda + LWA + CloudFront Behaviors, `X-Origin-Verify`, CSP estrita, CSRF, `Path=/admin`, IP anti-spoofing | `RF-09`, `RF-10`, `RNF-01`, `RNF-02`, `RNF-05`, `RNF-06`, `EX-01`–`EX-05`, `EX-10` | Confirmado | [[03-arquitetura]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `domain/project/*` + `application/use-cases/public/*` + `admin-projects/*` + `dynamoProjectRepo.ts` | Single-Table DynamoDB (`GSI1 INCLUDE`, `TransactWriteItems` slug lock, `BatchGetItem`), invalidação seletiva CloudFront | `RF-01`, `RF-04`, `RF-05`, `RF-11`, `RB-02`–`RB-05`, `RB-07`–`RB-11`, `RNF-01`, `RNF-02`, `EX-06`–`EX-08`, `EX-11`, `EX-12` | Confirmado | [[03-arquitetura]], [[01-requisitos]] |
| `domain/upload/*` + `admin-media/*` + `r2MediaStorage.ts` + `dynamoCvRepo.ts` + `dynamoStagedUploadRepo.ts` | 3 buckets Cloudflare R2 segregados, upload presigned 2 etapas + magic bytes + `MetadataDirective: REPLACE` + rollback compensatório | `RF-06`, `RF-11`, `RF-12`, `RB-03`, `RB-07`, `RB-10`, `RNF-05`, `RNF-06`, `EX-06`, `EX-12` | Confirmado | [[03-arquitetura]], [[01-requisitos]] |
| `domain/contact/*` + `SubmitContactMessageUseCase` + `admin-inbox/*` + `dynamoMessageRepo.ts` + `resendEmailNotifier.ts` + `turnstileVerifier.ts` | Persistência resiliente em `INBOX` (TTL 365d + check em código), Resend Free, Turnstile acessível, `ExportBackupUseCase` JSON v1.0 | `RF-07`, `RF-08`, `RF-13`, `RF-14`, `RB-06`, `RNF-03`, `RNF-05`, `RNF-08`, `RNF-09`, `EX-04`, `EX-05`, `EX-09`, `EX-10` | Confirmado | [[03-arquitetura]], [[01-requisitos]] |
| `domain/auth/*` + `application/use-cases/auth/*` + `dynamoAuthRepo.ts` + `dynamoRateLimitRepo.ts` + `scryptPasswordHasher.ts` | Auth própria (`scrypt`, SHA-256 sessões `24h`/`2h`, recuperação uso único 30m, rate limit/lockout DynamoDB TTL) | `RF-10`, `RB-01`, `RNF-05`, `RNF-06`, `EX-01`–`EX-03` | Confirmado | [[03-arquitetura]], [[01-requisitos]] |
| `domain/content/*` + `domain/seo/*` + `presentation/layouts/*` + `presentation/components/*` + `DESIGN.md` | Astro SSR + 1 ilha pública (`ContactFormIsland`) + `AdminAppIsland`, Shiki classes CSS, fontes self-hosted, WCAG 2.1 AA, SEO + JSON-LD seguro | `RF-01`–`RF-14`, `RB-12`, `RNF-01`–`RNF-04`, `RNF-09`, `PQ-06` | Confirmado | [[03-arquitetura]], [[DESIGN]] |
| `infrastructure/config/*` + `infrastructure/logging/logger.ts` + `infrastructure/cdn/*` | SSM 1 `GetParameter` JSON (singleton compartilhado), CloudWatch Logs 30d sem PII/segredos, AWS Budgets | `RNF-05`, `RNF-06`, `RNF-07`, `RNF-09` | Confirmado | [[03-arquitetura]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |

---

## Decisões e racional

| Decisão | Descartou | Motivo | Origem |
|---------|-----------|--------|--------|
| Refinar `@astrojs/node` de `mode: 'standalone'` para `mode: 'middleware'` com bootstrap `node:http` fino (`src/server/server.ts`) + `AWS_LWA_READINESS_CHECK_PATH=/healthz` | Usar `standalone` padrão do Astro sem wrapper HTTP | O `standalone` padrão serve `dist/client/` antes do `src/middleware.ts`, deixando `/_astro/*` e `public/*` fora do `X-Origin-Verify` e sem controle de `/healthz` loopback (`127.0.0.1`/`::1`/`::ffff:127.0.0.1`) do LWA; o wrapper `node:http` (~75 linhas, zero deps) resolve ambos os riscos mantendo o mesmo ZIP < 50 MB | [[03-arquitetura#Arquitetura de Segurança e Conformidade LGPD]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| Definir `security: { checkOrigin: false }` e `build: { inlineStylesheets: 'never' }` em `astro.config.mjs` | Manter `checkOrigin: true` e `inlineStylesheets: 'auto'` padrão do Astro | A Origin Request Policy omite `Host` (exigindo CSRF próprio via `PUBLIC_SITE_URL`) e `inlineStylesheets: 'auto'` inlinaria CSS `< 4 KB` quebrando `style-src-elem 'self'` nas rotas sem ilhas | [[03-arquitetura#Behaviors e políticas obrigatórias do Amazon CloudFront]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| `requestContext` com `clientIp` opcional nas rotas públicas + `requireClientIp` fail-closed nos endpoints de rate limit + retorno `{ rawIp, rateLimitKeyIp }` | Fail-closed global em todas as rotas; passar IPv6 `/64` para o Turnstile | Alinha-se ao Default Behavior `*` do CloudFront (sem `CloudFront-Viewer-Address`) sem derrubar páginas públicas, e envia `rawIp` válido ao Turnstile `siteverify` preservando anonimização `/64` nas chaves HMAC | [[03-arquitetura#Behaviors e políticas obrigatórias do Amazon CloudFront]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| CSP com hashes `'sha256-...'` extraídos por renderização SSR *in-memory* no pós-build (`scripts/generate-csp-hashes.ts`, `NODE_ENV=test` + `CSP_HASH_EXTRACTION_MODE=1`, ignorando JSON-LD) + `style-src-attr 'unsafe-inline'` restrito a `/` | Ler `.html` inexistentes em SSR; `Astro.locals.cspNonce` em `<astro-island>`; `'unsafe-inline'` em `script-src` | Resolve sem circularidade os hashes exatos de `<script>` e `<style>` do `astro-island` para público e `/admin`, preserva cache CloudFront e garante compatibilidade com Cloudflare Turnstile | [[03-arquitetura#Arquitetura de UI/UX, SEO, Acessibilidade, Desempenho e Disponibilidade]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| Ilha única shell `AdminAppIsland.tsx` em `/admin` + logout idempotente + backup via `fetch` + `Blob` | 5 ilhas React independentes em `admin/index.astro`; `<a href>` direto no backup | Coordena `EX-12` (abas + `beforeunload`), preserva rascunhos em `401 SESSION_EXPIRED` (`EX-02`) inclusive ao tentar exportar backup, e limpa cookie expirado no logout | [[02-especificacao#Cenários de exceção, erro e abuso (segurança)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| Fontes `Inter` e `JetBrains Mono` self-hosted (`@fontsource-variable/*`) + `shiki/core` com `createJavaScriptRegexEngine()` e `codeToTokens`/HAST classes | Google Fonts externo; Oniguruma WASM; `createCssVariablesTheme` (emite `style="..."`) | Preserva `font-src 'self'` e `style-src-attr 'none'` em `/projetos/:slug`, evita envio de IP a terceiros (`RNF-09`/LGPD) e reduz cold start e ZIP na Lambda | [[DESIGN#3. Tipografia (Self-Hosted)]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| Lightbox da galeria em `<dialog>` HTML5 nativo + `<script>` Astro (zero React em `/projetos` e `/projetos/:slug`) | Ilha React separada para o lightbox | Entrega trap de foco e `Escape` nativos do navegador com 0 KB de React em `/projetos` e `/projetos/:slug`, mantendo apenas 1 ilha React pública (`ContactFormIsland` em `/` sob `client:visible`) | [[DESIGN#5.5 Página de Estudo de Caso e Lightbox Acessível]], [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]] |
| Paleta simétrica Light/Dark em zinco/grafite + azul técnico (`--color-accent-hover: #336BF0` e `--color-danger-hover: #CC1F1F` no Dark; `--color-danger-solid: #B91C1C` no Light) + badges neutros uniformes | Tokens assimétricos; hover escuro falhando SC 1.4.11 (`< 3:1`) no Dark; cores por categoria nos badges | Alinhado às preferências visuais do proprietário e comprovado matematicamente `>= 4,5:1` / `>= 3,0:1` em 100% dos pares e estados hover em Light e Dark | [[DESIGN#2.4 Matriz de Verificação WCAG 2.1 AA (Light e Dark)]], [[04-insumo-design#Fechamento das preferências visuais (PQ-06)]] |

## Perguntas em aberto

Índice central em [[00-perguntas-em-aberto]].
- **Resolvida na Fase 4:** [[00-perguntas-em-aberto#^pq-06|PQ-06]] (sistema visual Dark + Light completo em [[DESIGN]] e validado nos 6 protótipos HTML do EngStudio).
- **Deploy (adiada para Fase 7):** escolha/registro do nome exato de domínio em [[00-perguntas-em-aberto#^pq-04|PQ-04]].

## Definição de pronto
- [x] módulos/pacotes com responsabilidades, limites, escopo negativo e direção de dependência unidirecional das 4 camadas definidos
- [x] tipos principais, catálogo de erros, portas e casos de uso definidos
- [x] componentes de interface com estados, acessibilidade e SEO definidos
- [x] `doc/vault/design/DESIGN.md` preenchido via `ui-ux-pro-max` com prova de contraste WCAG 2.1 AA (`PQ-06`), seção de acessibilidade, SEO e rastreamento
- [x] design de segurança definido nos contratos/fronteiras (validação, autorização, erros, serialização segura de JSON-LD e redação de logs/PII)
- [x] 3 riscos técnicos da Fase 3 resolvidos (`/healthz`, assets estáticos sob `X-Origin-Verify`, CSP estrita compatível com cache + ilhas + Turnstile + `security.checkOrigin` + `inlineStylesheets: 'never'`)
- [x] rastreamento com Fase 3 e RFs/RNFs preenchido
- [x] nenhum código de implementação prematuro (Fase 5)
- [x] todo item com `Origem` rastreável e aprovado na auditoria (rigor — 3 rodadas adversariais `revisor` com correção integral)
- [x] usuário validou item a item (gate humano final aprovado em 2026-12-25 após revisão interativa no EngStudio)

## Próximos passos
Commitar e mergear a Fase 4 validada (`docs/fase-04-design-modulos` → `main`, com os 7 refinamentos já sincronizados em [[03-arquitetura]] e [[00-perguntas-em-aberto#^pq-05|PQ-05]]) e iniciar a **Fase 5 — Desenvolvimento** seguindo o Fluxo por Feature (*spec-first* em `doc/vault/specs/<feature>.md`), começando pela fundação do projeto (`F5.1` — bootstrap Astro SSR `mode: 'middleware'` + Tailwind + tokens `DESIGN.md` + `server.ts` + `generate-csp-hashes.ts`).

## Navegação
← Anterior: [[03-arquitetura]] · → Próxima: [[05-desenvolvimento]]
