---
tipo: estado-atual
escopo: projeto
projeto: Portfolio
atualizado: 2026-12-27
---

# Estado atual — Portfolio

> Estado do **projeto** (o que está construído e o que falta). Atualizado ao fim
> de cada sessão pela skill `registrar-andamento`.

## Construído
- Esqueleto inicial do projeto (`AGENTS.md`, `.opencode/`, vault Obsidian em `doc/vault/`, `README.md`, `LICENSE`, `.gitignore`) + atualização do harness com gates de segurança, a11y/SEO e integração visual `eng-studio` (`doc/eng-studio/`).
- Fases 1 a 4 concluídas, validadas e na `main`: Requisitos (`01-requisitos.md`), Especificação (`02-especificacao.md`), Arquitetura (`03-arquitetura.md`), Design de Módulos e Sistema Visual (`04-design-modulos.md`, `doc/vault/design/DESIGN.md` e protótipos `doc/eng-studio/`).
- Índice de perguntas em aberto atualizado em `doc/vault/engenharia-software/00-perguntas-em-aberto.md` (`PQ-01`–`PQ-03`, `PQ-05`–`PQ-11` resolvidas; apenas a escolha/registro do nome exato do domínio em `PQ-04` permanece adiada para a Fase 7).
- **Fase 5 — `F5.1`** concluída, validada e na `main`: fundação Astro 7 SSR (`mode: 'middleware'`), tokens `DESIGN.md`, fontes `@fontsource-variable/*`, `server.ts`, `generate-csp-hashes.ts` e CI (`doc/vault/specs/f5-1-fundacao-ssr.md`).
- **Fase 5 — `F5.2`** concluída, validada e na `main`: camada `src/domain/` pura (entidades, schemas Zod, `slug`, `projectRules`, `magicBytes`, `markdown` Shiki JS engine sem `style=""`, `ipNormalizer`, `seo`) + testes unitários (`doc/vault/specs/f5-2-camada-domain.md`).
- **Fase 5 — `F5.3`** concluída e validada na branch `feat/f5-3-infra-usecases-http` (aguardando commit/merge): portas `src/application/ports/*`, casos de uso `src/application/use-cases/*`, adaptadores `src/infrastructure/*` (DynamoDB Single-Table, R2, Resend, Turnstile, `scrypt`/ULID, CloudFront, `container.ts`), pipeline HTTP (`cookies`, `csrfGuard`, `requestIp`, `cacheHeaders`, `securityMiddleware`, `middleware.ts`) e suíte de testes (22 arquivos / 96 testes verdes).

## Em andamento
- Versionamento do fechamento da **F5.3** na branch `feat/f5-3-infra-usecases-http` (e atualização da regra de modelos leves na skill `revisor`).

## Próximo
- Commitar e mergear a **F5.3** (`feat/f5-3-infra-usecases-http` → `main`) e iniciar a **F5.4** (rotas públicas SSR `/`, `/projetos`, `/projetos/:slug`, `/404`, `/cv`, `/sitemap.xml`, `/robots.txt`, `POST /api/contact`, `ContactFormIsland` e Lightbox `<dialog>`), seguida da **F5.5** (painel `/admin`).

## Riscos / pendências
- Manter disciplina de custo US$ 0,00/mês permanente durante a implementação (sem introduzir dependências pesadas que estourem ZIP < 50 MB ou serviços AWS fora da camada Always Free).
- Garantir na Fase 5/6 testes automatizados cobrindo 0 violações de CSP em Playwright (`/`, `/projetos`, `/projetos/:slug`, `/admin`), 0 violações críticas/sérias de WCAG 2.1 AA (`axe-core`) em Light e Dark (`360px`–`1440px`), `npm audit` e SAST.
- Escolha/registro do domínio próprio (`PQ-04`) e ativação das contas/alertas AWS Always Free (`US$ 0,01`), Cloudflare R2/DNS/Turnstile, Resend e monitor uptime gratuito na Fase 7.
