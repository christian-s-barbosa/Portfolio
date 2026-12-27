---
tipo: spec
feature: f5-5-painel-admin
fase: 5
data: 2026-12-27
status: validado
---

# Spec — F5.5: Painel `/admin` (Auth, Projetos, Upload R2, CV, INBOX, Backup e Preview)

> **Status:** `validado` · **Fase:** 5 (Desenvolvimento) · **Branch:** `feat/f5-5-painel-admin`
> **Referências:** [[04-design-modulos]], [[DESIGN]], [[03-arquitetura]], [[02-especificacao]], [[01-requisitos]]

---

## 1. Spec (O Quê)

### Objetivo
Implementar a camada completa de apresentação e endpoints do painel administrativo `/admin` definidos em [[04-design-modulos]] e [[DESIGN]], encerrando a Fase 5 — Desenvolvimento: os 13 endpoints `/admin/api/**`, o cliente HTTP tipado `adminApiClient.ts` (incluindo upload 2 etapas via `XMLHttpRequest` e download `Blob` do backup), as 4 páginas SSR `/admin/*` (incluindo pré-visualização autenticada compartilhando `CaseStudyView.astro`) e as ilhas React (`AdminLoginIsland`, `AdminRecoveryIsland` e ilha única shell `AdminAppIsland` com guarda de alterações não salvas `EX-12` e preservação de rascunho em `401 SESSION_EXPIRED` `EX-02`).

### Escopo
1. **Endpoints `/admin/api/**` (`src/pages/admin/api/`):**
   - `auth/login.ts` (`POST`): autentica via `LoginAdminUseCase`, seta `Set-Cookie: portfolio_admin_session` (`HttpOnly; SameSite=Lax; Path=/admin`; `Secure` em `production`), retorna `200`.
   - `auth/logout.ts` (`POST`): idempotente via `LogoutAdminUseCase`, sempre limpa o cookie (`Max-Age=0`), retorna `200`.
   - `auth/me.ts` (`GET`): retorna `AdminAuthMeResponse` via `GetAdminMeUseCase` (protegido por `adminAuthGuard`).
   - `auth/recovery/request.ts` (`POST`): `RequestPasswordRecoveryUseCase`, sempre retorna `200` genérico sem enumeração (ou `429`).
   - `auth/recovery/confirm.ts` (`POST`): `ConfirmPasswordRecoveryUseCase`, limpa cookie e retorna `200`.
   - `projects/index.ts` (`GET`/`POST`): `ListAdminProjectsUseCase` (`200`) e `CreateProjectUseCase` (`201`).
   - `projects/[id].ts` (`GET`/`PATCH`/`DELETE`): `GetAdminProjectUseCase` (`200`), `UpdateProjectUseCase` (`200`) e `DeleteProjectUseCase` (`204`).
   - `uploads/presign.ts` (`POST`) e `uploads/confirm.ts` (`POST`): `PresignUploadUseCase` e `ConfirmUploadUseCase`.
   - `cv.ts` (`GET`/`DELETE`): `GetAdminCvUseCase` (`200`) e `DeleteCvUseCase` (`204` idempotente).
   - `messages/index.ts` (`GET`) e `messages/[id].ts` (`PATCH`/`DELETE`): `ListInboxMessagesUseCase`, `ToggleMessageReadUseCase` e `DeleteInboxMessageUseCase` (`204`).
   - `backup/export.ts` (`GET`): `ExportBackupUseCase`, retorna JSON v1.0 com `Content-Disposition: attachment` e `no-store`/`noindex`.
2. **Cliente HTTP Administrativo (`src/presentation/http/adminApiClient.ts`):**
   - Envia `Content-Type: application/json` em todas as mutações (inclusive `DELETE` e `POST /admin/api/auth/logout`, atendendo `csrfGuard`), `credentials: 'same-origin'` e mapeamento tipado `AdminApiError` (`code`, `fieldErrors`, `details`, `retryAfterSec`).
   - Upload 2 etapas: `presign` → `XMLHttpRequest` `PUT` com `File` e callback de progresso para `<progress>` nativo (sem setar `Content-Length` manualmente) → `confirm`.
   - Backup: `fetch` + `Blob` para interceptar `401 SESSION_EXPIRED` sem descartar estado em memória.
3. **Layout e Páginas SSR (`/admin`):**
   - `AdminLayout.astro` (`noindex, nofollow`, `THEME_INIT_SCRIPT`, cabeçalho mínimo opcional para `/admin/login` e `/admin/recuperar`).
   - `pages/admin/login.astro` (`AdminLoginIsland client:load`).
   - `pages/admin/recuperar.astro` (`AdminRecoveryIsland client:load` lendo `?token=`).
   - `pages/admin/index.astro` (`AdminAppIsland client:load` protegido por `adminAuthGuard`).
   - `pages/admin/projetos/[id]/preview.astro` (protegido por `adminAuthGuard`, renderiza `CaseStudyView.astro` com `isPreview={true}`).
4. **Ilhas React e Views (`src/presentation/components/`):**
   - `shared/ConfirmDialog.tsx`: `<dialog role="alertdialog">` nativo com foco inicial em **"Cancelar"**, `Escape`, clique fora e botão destrutivo `--color-danger-solid`.
   - `islands/AdminLoginIsland.tsx` e `islands/AdminRecoveryIsland.tsx`.
   - `islands/AdminAppIsland.tsx`: shell único com barra superior + sub-barra de abas (`Projetos`, `CV`, `Mensagens (N)`, `Backup`), guarda `EX-12` (`beforeunload` + troca de abas), e modal de reautenticação inline em `401 SESSION_EXPIRED` (`EX-02`) preservando rascunho do editor em memória.
   - `admin/{AdminProjectsView,AdminProjectEditorView,AdminCvView,AdminInboxView,AdminBackupView}.tsx`.

### Critérios de Aceite Verificáveis
- **CA-01 (Proteção de Borda, CSRF e Auth):** Todas as rotas `/admin/api/**` (exceto login/logout/recovery) retornam `401` sem sessão; `/admin` e `/admin/projetos/:id/preview` retornam `302 Location: /admin/login` sem sessão; todas as mutações exigem `Origin`/`Referer` + `Content-Type: application/json` (`csrfGuard`); `logout` é idempotente e limpa o cookie; todas as respostas `/admin/**` carregam `Cache-Control: no-store` e `X-Robots-Tag: noindex, nofollow`.
- **CA-02 (Contratos dos 13 Endpoints `/admin/api/**`):** Cada endpoint delega exclusivamente aos casos de uso via `container.ts`, utiliza `parseJsonBodySafe` (`400` em JSON inválido) e `requireClientIp` nos fluxos de auth/recovery, e retorna status/envelopes fiéis a [[04-design-modulos]].
- **CA-03 (UI Administrativa, CSP `style-src-attr 'none'`, `EX-02` e `EX-12`):**
  - Zero `style=""` inline (inclusive `<progress value={pct} max={100}>` nativo sem width inline), zero cores hex hardcoded, zero emojis como ícone, zero `.innerHTML =` / `dangerouslySetInnerHTML`.
  - Lista de projetos com tabela desktop + cards empilhados mobile (`>= 360px`) e troca rápida de status `draft`↔`published`.
  - Editor com upload 2 etapas + `<progress>` + `alt text` + sugestão clicável em `409 SLUG_CONFLICT` + guarda `EX-12` + reautenticação inline em `401` (`EX-02`) sem perder dados digitados.
  - Caixa de entrada exibe indicador textual `"Não lida"` + borda lateral, aviso explícito quando `emailDeliveryStatus !== 'sent'`, ações ler/excluir via `ConfirmDialog`.
  - Backup exporta JSON v1.0 via `fetch` + `Blob` sem quebrar em `401`.
- **CA-04 (Qualidade & Gates):** `npm.cmd run build` (incluindo `generate-csp-hashes.ts`), `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test:coverage`, `npm.cmd run security:scan`, `npm.cmd audit --audit-level=high` e `revisor` leve (**1× `flash` + 1× Claude nível baixo**, fallback **`Gemini Helium (Low)`**) passam integralmente.

---

## 2. Plano (O Como)

| ID | Tarefa | Definition of Done (DoD) |
|----|--------|--------------------------|
| **T1** | Implementar `src/presentation/http/adminApiClient.ts` e todos os 13 endpoints em `src/pages/admin/api/**` | Todos os contratos HTTP/cookie/CSRF/auth aderentes a [[04-design-modulos]] |
| **T2** | Evoluir `AdminLayout.astro` e implementar `ConfirmDialog.tsx`, `AdminLoginIsland.tsx`, `AdminRecoveryIsland.tsx` e páginas `login.astro`, `recuperar.astro`, `projetos/[id]/preview.astro` | Fluxos de login, lockout, recuperação e preview autenticado completos |
| **T3** | Implementar `AdminAppIsland.tsx` e as 5 views (`AdminProjectsView`, `AdminProjectEditorView`, `AdminCvView`, `AdminInboxView`, `AdminBackupView`) + `pages/admin/index.astro` | Shell único com `EX-12`, reautenticação `EX-02`, upload R2 `<progress>`, mobile `>= 360px` e zero `style=""` |
| **T4** | Escrever testes unitários e de integração (`adminApiClient.test.ts` + `adminRoutes.test.ts`) | Cobertura de auth/CSRF/cookie/302/401, endpoints `/admin/api/**`, `adminApiClient` (incl. `401`, `Content-Type` em DELETE/logout, `Blob` backup) |
| **T5** | Rodar gates `verificar` e `revisor` leve, validar a spec e marcar Fase 5 pronta para Fase 6 | Todos os gates com PASS e docs atualizados |
