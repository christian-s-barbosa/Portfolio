---
tipo: spec
feature: f5-3-infra-usecases-http
fase: 5
data: 2026-12-25
status: validado
---

# Spec — F5.3: Adaptadores `infrastructure/`, Casos de Uso e Middlewares HTTP

> **Status:** `validado` · **Fase:** 5 (Desenvolvimento) · **Branch:** `feat/f5-3-infra-usecases-http`
> **Referências:** [[04-design-modulos]], [[03-arquitetura]], [[02-especificacao]], [[01-requisitos]]

---

## 1. Spec (O Quê)

### Objetivo
Implementar as camadas de aplicação (`src/application/`), infraestrutura concreta (`src/infrastructure/`) e o pipeline HTTP completo (`src/presentation/http/` + `src/middleware.ts`) definidos em [[04-design-modulos]] e [[03-arquitetura]], entregando 100% da lógica de negócio orquestrada, persistência Single-Table DynamoDB, storage segregado Cloudflare R2, notificações Resend, verificação Turnstile, criptografia `scrypt`/ULID/HMAC, invalidação best-effort CloudFront e guardas HTTP (`csrfGuard`, `adminAuthGuard`, `requestIp`, `cookies`, `cacheHeaders`).

### Escopo
1. **Portas abstratas (`src/application/ports/`):**
   - `projectRepository.ts`, `cvRepository.ts`, `messageRepository.ts`, `authRepository.ts`, `rateLimitRepository.ts`, `stagedUploadRepository.ts`, `mediaStoragePort.ts`, `emailNotifierPort.ts`, `antiSpamVerifierPort.ts`, `cacheInvalidatorPort.ts` (somando-se a `secretsProviderPort.ts` e `systemPorts.ts` da F5.1).
2. **Casos de uso (`src/application/use-cases/`):**
   - `public/`: `getHomeData`, `listPublishedProjects`, `getPublishedProjectBySlug`, `getSitemapEntries`, `resolveCvDownload`, `submitContactMessage`.
   - `auth/`: `loginAdmin`, `validateAdminSession`, `getAdminMe`, `logoutAdmin`, `requestPasswordRecovery`, `confirmPasswordRecovery`.
   - `admin-projects/`: `listAdminProjects`, `getAdminProject`, `createProject`, `updateProject`, `deleteProject`.
   - `admin-media/`: `presignUpload`, `confirmUpload`, `getAdminCv`, `deleteCv`.
   - `admin-inbox/`: `listInboxMessages`, `toggleMessageRead`, `deleteInboxMessage`, `exportBackup`.
3. **Adaptadores concretos (`src/infrastructure/`):**
   - `dynamodb/`: `client.ts`, `keyBuilder.ts`, `dynamoProjectRepo.ts`, `dynamoCvRepo.ts`, `dynamoMessageRepo.ts`, `dynamoAuthRepo.ts`, `dynamoRateLimitRepo.ts`, `dynamoStagedUploadRepo.ts`.
   - `storage/r2MediaStorage.ts`: cliente S3 `forcePathStyle: true` sobre `portfolio-staging` e `portfolio-media`.
   - `email/resendEmailNotifier.ts`: envio via `fetch` nativo Node 22 contra API do Resend (`RESEND_FROM_EMAIL`, HTML escapado, timeout curto).
   - `security/`: `turnstileVerifier.ts` (`rawIp` sem `/64`), `scryptPasswordHasher.ts` (`node:crypto` `scrypt` + `timingSafeEqual`), `cryptoIdGenerator.ts` (ULID monotônico puro, UUIDv4, token 256-bit, SHA-256, HMAC-SHA256, `SystemClock`).
   - `cdn/cloudfrontInvalidator.ts`: `CreateInvalidationCommand` best-effort.
   - `container.ts`: composition root completo conectando todas as dependências (mantendo stub seguro exclusivo em `NODE_ENV=test && CSP_HASH_EXTRACTION_MODE=1`, fail-closed em `production`).
4. **Pipeline HTTP e helpers (`src/presentation/http/` + `src/middleware.ts` + `src/env.d.ts`):**
   - `cookies.ts`: parse/serialize/clear do cookie `portfolio_admin_session` (`HttpOnly; Secure; SameSite=Lax; Path=/admin; Max-Age=86400`).
   - `csrfGuard.ts`: validação estrita `Origin`-first (sem fallback para `Referer` se `Origin` presente e divergente), `Referer` apenas se `Origin` ausente, e `Content-Type` iniciando com `application/json` em mutações `/admin/api/*` e `POST /api/contact`.
   - `requestIp.ts`: extração opcional `clientIp` em `requestContext` + `requireClientIp` fail-closed (`400 BAD_REQUEST`) em `production` e fallback `127.0.0.1` em `development`/`test`.
   - `cacheHeaders.ts`: presets de `Cache-Control` e `X-Robots-Tag` da Fase 3.
   - `securityMiddleware.ts` + `src/middleware.ts`: pipeline ordenado (1) `requestContext` → (2) `securityHeaders` + `errorMapper` → (3) `csrfGuard` → (4) `adminAuthGuard` (exceções explícitas, redirect `302` relativo `/admin/login` em SSR, `401 JSON` em `/admin/api/*`).

### Fora de Escopo (F5.3)
- Páginas públicas definitivas, endpoints `/api/contact`, `/cv`, `/sitemap.xml`, `/robots.txt` e `ContactFormIsland` (escopo de `F5.4`).
- Painel `/admin` UI (`AdminAppIsland` e views) e endpoints `/admin/api/**` (escopo de `F5.5`).

### Critérios de Aceite Verificáveis
- **CA-01 (Fronteiras & Tipagem):** `eslint .` e `npm.cmd run typecheck` passam com 0 erros/warnings/hints, preservando 100% as regras unidirecionais (`application/` depende apenas de `domain/` e `application/ports/`).
- **CA-02 (Autenticação, Lockout & Recuperação anti-DoS):**
  - `LoginAdminUseCase` verifica `checkLoginLockout(ipHmac)` **antes** de `RL#login#global` (IP bloqueado retorna `429` sem consumir teto global), executa `scrypt` dummy em tempo constante quando credencial ausente/e-mail divergente, reseta lockout em login válido e grava sessão `24h`/`2h`.
  - `ValidateAdminSessionUseCase` valida `now < absoluteExpiresAt && now < idleExpiresAt` em código e renova `idleExpiresAt` apenas com debounce `>= 300s`.
  - `LogoutAdminUseCase` é idempotente mesmo com sessão expirada/ausente.
  - `RequestPasswordRecoveryUseCase` incrementa `RL#recovery#<ip>` (`3/h`) e `RL#recovery#global` (`3/h`) **incondicionalmente antes** da checagem de e-mail (`EX-03`, sem enumeração).
  - `ConfirmPasswordRecoveryUseCase` aplica `RL#recovery_confirm` (`5/15 min`), faz pré-checagem barata `findRecoveryToken` antes de `scrypt`/`TransactWriteItems`, consome atomicamente e revoga todas as sessões ativas.
- **CA-03 (Contato resiliente & LGPD):**
  - `SubmitContactMessageUseCase` descarta honeypot silenciosamente, aplica rate limit `5/h` sobre `HMAC(rateLimitKeyIp)`, verifica Turnstile com `rawIp` (sem `/64`), persiste com `emailDeliveryStatus: 'pending'` e `expiresAt = now + 365d`, dispara Resend e atualiza status (`'sent'`/`'failed'`) em `try/catch` best-effort sem descartar a mensagem (`RB-06`, `EX-09`).
- **CA-04 (Upload 2 etapas, Projetos & Rollback Compensatório):**
  - `PresignUploadUseCase` valida limite (`2 MB` imagem / `5 MB` CV — `413` se exceder, `422` se `<= 0`) sem colocar `Content-Length` em `requiredHeaders`.
  - `ConfirmUploadUseCase` inspeciona `HeadObject` + `Range` (evitando `416` em arquivo vazio `sizeBytes === 0`), valida magic bytes (`415` apagando `tmp/`), promove CV direto com rollback em erro DynamoDB ou registra `STAGED_UPLOAD` (TTL 24h) com `previewUrl` (15 min) para imagens.
  - `CreateProjectUseCase` / `UpdateProjectUseCase` validam pertencimento estrito de chaves `existing` (`400`), duplicidade (`422`), executam promoção R2 + `TransactWriteItems` no mesmo `try/catch` com **rollback compensatório (`deleteFromPublicMedia(promotedKeys)`)** em qualquer falha (`409`/`503`), removem mídias substituídas por diff apenas após commit no banco e disparam `invalidateBestEffort(['/', '/projetos*', '/sitemap.xml'])` quando `previous?.status === 'published' || next.status === 'published'`.
  - `DeleteProjectUseCase` remove projeto + lock em transação e limpa objetos R2 em best-effort sem retornar falso `503` após exclusão no banco (`RB-10`).
- **CA-05 (Adaptadores DynamoDB Single-Table & R2):**
  - `keyBuilder.ts` produz chaves idênticas à tabela da Fase 3 (`PROJECT#<id>/META`, `SLUG#<slug>/LOCK`, `STAGED_UPLOAD#<id>/META`, `CONFIG#CV/CURRENT`, `INBOX/MSG#<ulid>`, `AUTH#OWNER/CREDENTIAL`, `SESSIONS#OWNER/SESSION#<hash>`, `RECOVERY#<hash>/META`, `RL#<scope>#<key>/STATE`).
  - `dynamoProjectRepo.ts` usa `TransactWriteItems` (2/3/2 itens) e `BatchGetItem` com retry em `UnprocessedKeys` (zero `Scan`); `dynamoMessageRepo.ts` itera `LastEvaluatedKey` e filtra `expiresAt > now`; `dynamoRateLimitRepo.ts` reinicia contador após expiração de janela/lockout.
  - `r2MediaStorage.ts` usa `forcePathStyle: true`, `HeadObject` antes de `Range`, e `MetadataDirective: 'REPLACE'`.
- **CA-06 (Middlewares HTTP — CSRF, Auth & IP):**
  - `csrfGuard` valida `Origin`-first (sem fallback se divergir), `Referer` só se `Origin` ausente, e `Content-Type: application/json` em mutações `/admin/api/*` e `POST /api/contact`.
  - `adminAuthGuard` libera exatamente as 6 exceções públicas, redireciona `302 Location: /admin/login` relativo em SSR protegido e retorna `401 JSON` (`UNAUTHENTICATED`/`SESSION_EXPIRED`) em `/admin/api/*`.
  - `requestContext` extrai `clientIp` opcional sem derrubar rotas públicas; `requireClientIp` falha fechado (`400`) em `production` e usa `127.0.0.1` em `development`/`test`.
- **CA-07 (Qualidade & Gates):** `npm.cmd run build`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test:coverage`, `npm.cmd run security:scan`, `npm.cmd audit --audit-level=high` e `revisor` leve (**1× `flash` + 1× Claude nível baixo**, com fallback para **`Gemini Helium (Low)`** quando Claude não estiver disponível) passam integralmente.

---

## 2. Plano (O Como)

### Dependências AWS SDK v3 Adicionais (Produção)
- `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@aws-sdk/client-cloudfront`.
- Zero SDK extra para Resend (`fetch` nativo Node 22) e zero dependência externa para ULID (gerador monotônico sobre `node:crypto`).

### Tarefas e Definition of Done (DoD)

| ID | Tarefa | Definition of Done (DoD) |
|----|--------|--------------------------|
| **T1** | Instalar AWS SDK v3 modulares e validar `npm audit` = 0 | Pacotes instalados sem vulnerabilidades |
| **T2** | Implementar as 10 portas em `src/application/ports/` | Contratos 100% fiéis a [[04-design-modulos]] |
| **T3** | Implementar todos os casos de uso em `src/application/use-cases/{public,auth,admin-projects,admin-media,admin-inbox}/` | Todos os fluxos críticos, rollback compensatório, precedência anti-DoS e invalidação seletiva implementados |
| **T4** | Implementar adaptadores `src/infrastructure/{dynamodb,storage,email,security,cdn}/` e atualizar `container.ts` | Single-Table sem `Scan`, R2 path-style + `MetadataDirective: REPLACE`, Resend escapado, Turnstile `rawIp`, `scrypt` + ULID, CloudFront best-effort |
| **T5** | Implementar `cookies.ts`, `csrfGuard.ts`, `requestIp.ts`, `cacheHeaders.ts`, atualizar `securityMiddleware.ts`, `middleware.ts` e `env.d.ts` | Pipeline HTTP completo nas 4 ordens da Fase 4 |
| **T6** | Escrever testes unitários e integração cobrindo casos de uso críticos, adaptadores e middlewares HTTP | Precedência lockout vs global, recuperação anti-DoS, rollback compensatório R2, contato resiliente, CSRF `Origin`-first, `adminAuthGuard`, `keyBuilder`, `scrypt`, ULID e `r2MediaStorage` testados |
| **T7** | Rodar gates `verificar` e `revisor` leve (1× `flash` + 1× Claude nível baixo, fallback `Gemini Helium (Low)`) e validar a spec | Todos os gates com PASS e spec atualizada para `status: validado` |
