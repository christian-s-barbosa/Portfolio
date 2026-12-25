---
tipo: estado-atual
escopo: projeto
projeto: Portfolio
atualizado: 2026-12-25
---

# Estado atual — Portfolio

> Estado do **projeto** (o que está construído e o que falta). Atualizado ao fim
> de cada sessão pela skill `registrar-andamento`.

## Construído
- Esqueleto inicial do projeto (`AGENTS.md`, `.opencode/`, vault Obsidian em `doc/vault/`, `README.md`, `LICENSE`, `.gitignore`) + atualização do harness com gates de segurança, a11y/SEO e integração visual `eng-studio` (`doc/eng-studio/`).
- Fase 1 — Levantamento de Requisitos concluída, validada e na `main` (`doc/vault/engenharia-software/01-requisitos.md` + `01-insumo-entrevista.md`).
- Fase 2 — Especificação concluída, validada e na `main` (`doc/vault/engenharia-software/02-especificacao.md` + `02-insumo-especificacao.md`).
- Fase 3 — Arquitetura concluída, validada e na `main` (`doc/vault/engenharia-software/03-arquitetura.md` + `03-insumo-arquitetura.md`), sincronizada com o refinamento `@astrojs/node` `mode: 'middleware'` + `server.ts` e `Content-Type` na Custom Origin Request Policy da Fase 4.
- Fase 4 — Design de Módulos e Sistema Visual concluída, auditada em 3 rodadas adversariais (`revisor`), revisada visualmente nos 6 protótipos HTML navegáveis do `eng-studio` e validada no Gate humano final na branch `docs/fase-04-design-modulos` (`doc/vault/engenharia-software/04-design-modulos.md`, `04-insumo-design.md`, `doc/vault/design/DESIGN.md` e `doc/eng-studio/`), resolvendo **`PQ-06`**.
- Índice de perguntas em aberto atualizado em `doc/vault/engenharia-software/00-perguntas-em-aberto.md` (`PQ-01`–`PQ-03`, `PQ-05`–`PQ-11` resolvidas; apenas a escolha/registro do nome exato do domínio em `PQ-04` permanece adiada para a Fase 7).

## Em andamento
- Versionamento do fechamento da Fase 4 (e da atualização do harness + `doc/eng-studio/`) na branch `docs/fase-04-design-modulos` e preparação para iniciar a Fase 5 — Desenvolvimento.

## Próximo
- Commitar e mergear a Fase 4 (`docs/fase-04-design-modulos` → `main`) e iniciar a **Fase 5 — Desenvolvimento** seguindo o Fluxo por Feature (*spec-first* em `doc/vault/specs/<feature>.md`), começando pela feature `F5.1` (bootstrap Astro SSR `mode: 'middleware'` + Tailwind + tokens `DESIGN.md` + `server.ts` + `generate-csp-hashes.ts`).

## Riscos / pendências
- Manter disciplina de custo US$ 0,00/mês permanente durante a implementação (sem introduzir dependências pesadas que estourem ZIP < 50 MB ou serviços AWS fora da camada Always Free).
- Garantir na Fase 5/6 testes automatizados cobrindo 0 violações de CSP em Playwright (`/`, `/projetos`, `/projetos/:slug`, `/admin`), 0 violações críticas/sérias de WCAG 2.1 AA (`axe-core`) em Light e Dark (`360px`–`1440px`), `npm audit` e SAST.
- Escolha/registro do domínio próprio (`PQ-04`) e ativação das contas/alertas AWS Always Free (`US$ 0,01`), Cloudflare R2/DNS/Turnstile, Resend e monitor uptime gratuito na Fase 7.
