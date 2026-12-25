---
tipo: spec
feature: f5-2-camada-domain
fase: 5
data: 2026-12-25
status: validado
---

# Spec — F5.2: Camada `domain/` Pura + Testes Unitários

> **Status:** `validado` · **Fase:** 5 (Desenvolvimento) · **Branch:** `feat/f5-2-camada-domain`
> **Referências:** [[04-design-modulos]], [[01-requisitos]], [[02-especificacao]], [[03-arquitetura]]

---

## 1. Spec (O Quê)

### Objetivo
Implementar integralmente a **Camada 1 (`src/domain/`)** do monolito modular definido em [[04-design-modulos]] — 100% pura (zero I/O, zero SDK AWS/HTTP, zero leitura de `process.env`), com tipos, schemas Zod, regras de negócio (`RB-01`–`RB-12`), segurança de conteúdo/mídia/IP e cobertura unitária rigorosa via Vitest.

### Escopo (Módulos em `src/domain/`)
1. `src/domain/project/`:
   - `projectTypes.ts`: `ProjectArea`, `ProjectStatus`, `AllowedImageMime`, `ImageAsset`, `ProjectMediaInput`, `ProjectSummary`, `Project`, `RenderedCaseStudyHtml`.
   - `slug.ts`: `normalizeSlug(raw)`, `isValidSlug(slug)`, `generateUniqueSuggestion(baseSlug, suffix)`.
   - `projectSchemas.ts`: schemas Zod para criação (`createProjectSchema`), atualização parcial (`updateProjectSchema`), mídia (`projectMediaInputSchema`, `imageAssetSchema`) e filtro de query (`projectAreaQuerySchema`).
   - `projectRules.ts`: `validateProjectForSave(input, current?)`, `computePublishedGsi1Sk(project)`, `sortPublishedProjects(projects)`, `selectHomeProjects(published)`, `filterProjectsByArea(published, area)`, `detectDuplicateMediaReferences(coverImage, gallery)`.
2. `src/domain/cv/`:
   - `cvTypes.ts`: `CvRecord`, `cvRecordSchema`, `sanitizeCvFileName(rawName?)` (fallback `'curriculo.pdf'`, limite `<= 5_242_880` bytes).
3. `src/domain/contact/`:
   - `contactTypes.ts`: `EmailDeliveryStatus`, `ContactMessage`, `ContactInput`.
   - `contactSchemas.ts`: `contactInputSchema` (`name` 2..120, `email` válido `<= 254`, `message` 10..4000, `turnstileToken`, `website?` honeypot).
4. `src/domain/auth/`:
   - `authTypes.ts`: `OwnerCredential`, `AdminSession`, `RecoveryToken`, `RateLimitState`, `AdminAuthMeResponse`.
   - `authSchemas.ts`: `loginInputSchema`, `recoveryRequestSchema`, `recoveryConfirmSchema` (`newPassword >= 12` chars, `rawToken` hexadecimal opaco válido).
5. `src/domain/upload/`:
   - `uploadTypes.ts`: `UploadPurpose`, `StagedUpload`, `VerifiedMediaKind`, `ConfirmedCvResult`, `ConfirmedProjectMediaResult`, limites `MAX_IMAGE_BYTES = 2_097_152`, `MAX_CV_BYTES = 5_242_880`.
   - `uploadSchemas.ts`: `presignUploadSchema`, `confirmUploadSchema` (`uploadId` UUIDv4 estrito).
   - `magicBytes.ts`: `detectVerifiedMedia(prefixBytes, purpose)` — detector puro em `Uint8Array` para `JPEG`, `PNG`, `WebP`, `AVIF` (major brand `avif`/`avis` e `mif1` com compatible brand `avif`/`avis`) e `PDF` (`%PDF-`); nega explicitamente SVG (`<svg`/`<?xml`), payloads vazios e tipos incompatíveis com `purpose`.
6. `src/domain/backup/`:
   - `backupTypes.ts`: `BackupMediaManifestEntry`, `BackupProjectEntry`, `BackupPayloadV1`, `buildBackupPayloadV1(...)`, `BACKUP_LGPD_NOTICE`.
7. `src/domain/content/`:
   - `markdown.ts`: `renderSafeCaseStudyMarkdown(markdown): Promise<string>`, `renderCaseStudySections(project): Promise<RenderedCaseStudyHtml>` usando `marked` + `shiki/core` com `createJavaScriptRegexEngine()` (zero WASM) e gramáticas enxutas (`ts/tsx/js/python/sql/bash/json/yaml/html/css`) emitindo classes `.tok-*` sem `style=""`, seguido por sanitizador allowlist estrita bloqueando `<script>`, `<iframe>`, `on*`, `javascript:`, `data:` e `style=""`, e forçando `rel="noopener noreferrer"` + `target="_blank"` em links externos.
   - `profileContent.ts`: objeto imutável tipado `STATIC_PROFILE_CONTENT` (`StaticProfileContent` — Hero, Sobre/Trajetória, 3 grupos de competências `Full-Stack`, `Ciência de Dados`, `RPA`, e 3 canais diretos LinkedIn/GitHub/E-mail sem WhatsApp).
8. `src/domain/seo/`:
   - `seoTypes.ts`: `SeoMetadata`, `JsonLdPerson`, `JsonLdCreativeWork`, `JsonLdBreadcrumbList` e builders puros (`buildPersonJsonLd`, `buildCreativeWorkJsonLd`, `buildBreadcrumbJsonLd`).
9. `src/domain/security/`:
   - `ipNormalizer.ts`: `NormalizedClientIp`, `parseViewerAddress(header): NormalizedClientIp | null` — extrai `{ rawIp, rateLimitKeyIp }` sem porta efêmera de `CloudFront-Viewer-Address` para IPv4 e IPv6 (`[IPv6]:porta` ou `IPv6:porta`), expandindo `::` em 8 hextetos e gerando prefixo `/64` canônico para `rateLimitKeyIp`.

### Fora de Escopo (F5.2)
- Casos de uso (`src/application/use-cases/*`) e adaptadores DynamoDB/R2/Resend/Turnstile (`src/infrastructure/*`) — escopo de `F5.3`.
- Rotas SSR/API completas e componentes de UI — escopo de `F5.4` e `F5.5`.

### Critérios de Aceite Verificáveis
- **CA-01 (Pureza & Fronteiras):** Todos os módulos em `src/domain/` passam no `eslint .` respeitando 100% a Fronteira 1 (zero imports de `application/`, `infrastructure/`, `presentation/`, `@aws-sdk/*`, `astro:*` ou I/O) e no `npm.cmd run typecheck` (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`).
- **CA-02 (`slug.ts` & `projectRules.ts`):**
  - `normalizeSlug` normaliza NFD/acentos, colapsa hífens, trunca em 80 chars e aplica fallback determinístico `'projeto'` quando o resultado tem `< 2` chars.
  - `generateUniqueSuggestion` garante `suggestedSlug.length <= 80` truncando a base para `80 - suffix.length` antes de anexar `-2`, `-3`, etc.
  - `validateProjectForSave` aplica regras `draft` (somente `title` obrigatório; `alt` `0..200`) vs `published` (campos essenciais, capa com `alt` `3..200`, galeria `<= 5` com `alt` `3..200`, `>= 1` área, `>= 1` tag, bloqueio de remoção de capa sem substituição, rejeição de `uploadId`/chave `existing` duplicados entre `coverImage` e `gallery`).
  - `computePublishedGsi1Sk` gera `<effectiveMonth>#<publishedAtIso>#<id>` onde `effectiveMonth = projectDate ?? publishedAtIso.slice(0, 7)`.
  - `selectHomeProjects` retorna de 1 a 3 destacados sem completar com não destacados; faz fallback para até 3 publicados mais recentes somente com 0 destacados.
  - `filterProjectsByArea` aceita `fullstack | dados | rpa` e faz fallback seguro para `'all'` em qualquer valor inválido.
- **CA-03 (`magicBytes.ts` & `uploadSchemas.ts`):**
  - Detecta fielmente `JPEG`, `PNG`, `WebP`, `AVIF` (tanto major brand `avif`/`avis` quanto major brand `mif1` com compatible brand `avif`/`avis`) para `cover | gallery`, e `PDF` (`%PDF-`) para `cv`.
  - Rejeita `Uint8Array` vazio, `<svg`/`<?xml`, arquivos adulterados (ex.: PDF enviado como `cover`, PNG enviado como `cv`) e `uploadId` que não seja UUIDv4 estrito.
- **CA-04 (`markdown.ts` — Shiki + Sanitização XSS):**
  - Renderiza Markdown GFM com realce via `shiki/core` + `createJavaScriptRegexEngine()` (zero WASM) gerando `<pre class="shiki">` e `<span class="tok-*">` com **zero atributos `style=""`** no HTML final.
  - Neutraliza payloads XSS (`<script>`, `<img onerror=...>`, `<iframe src=...>`, `<svg onload=...>`, `[clique](javascript:alert(1))`, `[x](data:text/html,...)`, atributos `style="..."`) e adiciona `rel="noopener noreferrer"` em links externos.
- **CA-05 (`ipNormalizer.ts`):**
  - Extrai `{ rawIp, rateLimitKeyIp }` corretamente de IPv4 (`203.0.113.10:54321`), IPv6 com colchetes (`[2001:db8::1]:443`), IPv6 sem colchetes com porta (`2001:db8:85a3::8a2e:370:7334:12345`), IPv4-mapped IPv6 e retorna `null` para entradas vazias/inválidas.
  - Em IPv6, `rawIp` preserva o endereço completo canônico sem porta (para Turnstile `siteverify`) e `rateLimitKeyIp` reduz exatamente ao prefixo `/64` canônico (para HMAC de rate limit).
- **CA-06 (Schemas & Contratos de `cv`, `contact`, `auth`, `backup`, `profileContent`, `seo`):**
  - Todos os tipos e schemas espelham exatamente [[04-design-modulos]] (incluindo `sanitizeCvFileName`, honeypot em contato, senha `>= 12` na recuperação, `BackupPayloadV1` com `schemaVersion: '1.0'` e `mediaManifest`, `STATIC_PROFILE_CONTENT` sem WhatsApp e builders JSON-LD).
- **CA-07 (Qualidade & Gates):** `npm.cmd run build`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test:coverage`, `npm.cmd run security:scan`, `npm.cmd audit --audit-level=high` e dupla revisão adversarial (`revisor`) passam integralmente.

---

## 2. Plano (O Como)

### Dependências Puras Adicionais (Produção)
- `marked` — parser Markdown GFM leve e puro.
- `shiki` (ou `@shikijs/core` + `@shikijs/engine-javascript` + `@shikijs/langs`) — realce de sintaxe JS puro sem WASM Oniguruma (optando pelos pacotes modulares `@shikijs/core`, `@shikijs/engine-javascript` e gramáticas explícitas para manter o bundle da Lambda o menor possível!).
- `sanitize-html` + `@types/sanitize-html` — sanitizador HTML por allowlist estrita em Node puro sem JSDOM.

### Mapa de Arquivos a Criar
- `src/domain/project/{projectTypes.ts,slug.ts,projectSchemas.ts,projectRules.ts}`
- `src/domain/cv/cvTypes.ts`
- `src/domain/contact/{contactTypes.ts,contactSchemas.ts}`
- `src/domain/auth/{authTypes.ts,authSchemas.ts}`
- `src/domain/upload/{uploadTypes.ts,uploadSchemas.ts,magicBytes.ts}`
- `src/domain/backup/backupTypes.ts`
- `src/domain/content/{markdown.ts,profileContent.ts}`
- `src/domain/seo/seoTypes.ts`
- `src/domain/security/ipNormalizer.ts`
- `tests/unit/domain/{slug.test.ts,projectRules.test.ts,magicBytes.test.ts,markdown.test.ts,ipNormalizer.test.ts,schemasAndTypes.test.ts}`

---

## 3. Tarefas e Definition of Done (DoD)

| ID | Tarefa | Definition of Done (DoD) |
|----|--------|--------------------------|
| **T1** | Instalar dependências puras (`marked`, `@shikijs/core`, `@shikijs/engine-javascript`, gramáticas selecionadas, `sanitize-html`, `@types/sanitize-html`) e confirmar `npm audit` = 0 vulnerabilidades | Pacotes instalados, `npm audit` com 0 vulnerabilidades e zero dependência de WASM/JSDOM |
| **T2** | Implementar `domain/project/*`, `domain/cv/*`, `domain/contact/*` e `domain/auth/*` | Todos os tipos, schemas Zod e invariantes (`RB-01`–`RB-12`) alinhados a [[04-design-modulos]] |
| **T3** | Implementar `domain/upload/*` (`magicBytes.ts`), `domain/backup/*`, `domain/content/*` (`markdown.ts` + `profileContent.ts`), `domain/seo/*` e `domain/security/ipNormalizer.ts` | Detector de magic bytes cobre JPEG/PNG/WebP/AVIF(`mif1`)/PDF e bloqueia SVG; Shiki JS engine emite `.tok-*` sem `style=""`; sanitização bloqueia XSS; `ipNormalizer` normaliza IPv4 e IPv6 `/64` |
| **T4** | Escrever suítes Vitest unitárias cobrindo 100% dos módulos `domain/` e edge cases | Testes cobrindo todos os critérios `CA-02`–`CA-06` com cobertura alta em `src/domain/` |
| **T5** | Rodar gates `verificar` e `revisor` (2 revisores independentes) e validar a spec | Build, typecheck, lint, testes+cobertura, `security:scan`, `npm audit` e ambos os revisores com **PASS**; spec atualizada para `status: validado` |
