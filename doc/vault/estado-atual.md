---
tipo: estado-atual
escopo: projeto
projeto: Portfolio
atualizado: 2026-12-24
---

# Estado atual — Portfolio

> Estado do **projeto** (o que está construído e o que falta). Atualizado ao fim
> de cada sessão pela skill `registrar-andamento`.

## Construído
- Esqueleto inicial do projeto (`AGENTS.md`, `.opencode/`, vault Obsidian em `doc/vault/`, `README.md`, `LICENSE`, `.gitignore`).
- Fase 1 — Levantamento de Requisitos concluída, validada e mergeada na `main` (`doc/vault/engenharia-software/01-requisitos.md` + `01-insumo-entrevista.md`).
- Fase 2 — Especificação concluída, validada e mergeada na `main` (`doc/vault/engenharia-software/02-especificacao.md` + `02-insumo-especificacao.md`).
- Fase 3 — Arquitetura concluída, aprovada com duplo PASS na auditoria adversarial (`revisor`, Rodada 3) e validada no gate humano na branch `docs/fase-03-arquitetura` (`doc/vault/engenharia-software/03-arquitetura.md` + `03-insumo-arquitetura.md`), resolvendo `PQ-05`, `PQ-11` e o DNS gratuito de `PQ-04`.
- Índice de perguntas em aberto atualizado em `doc/vault/engenharia-software/00-perguntas-em-aberto.md` (`PQ-01`–`PQ-03`, `PQ-05`, `PQ-07`–`PQ-11` resolvidas; `PQ-06` aberta para Fase 4 e escolha do nome do domínio em `PQ-04` para Fase 7).

## Em andamento
- Versionamento da conclusão da Fase 3 (`docs/fase-03-arquitetura`) e preparação para iniciar a Fase 4 — Design de módulos.

## Próximo
- Commitar a Fase 3 validada na branch `docs/fase-03-arquitetura` e avançar para a **Fase 4 — Design de módulos** (`doc/vault/engenharia-software/04-design-modulos.md` + `doc/vault/design/DESIGN.md` via `ui-ux-pro-max`).

## Riscos / pendências
- Manter controlado o escopo do painel administrativo definido em `PQ-01`, `PQ-03` e `PQ-09` (projetos, CV em PDF, caixa de entrada com lida/excluir, preview de rascunho e exportação manual) para preservar a entrega enxuta do MVP.
- Validar na Fase 4 a compatibilidade prática de CSP estrita com ilhas Astro/Turnstile, o endpoint de prontidão do AWS Lambda Web Adapter (`/healthz`) e a entrega de assets estáticos (`_astro/*`, `public/*`) sob `X-Origin-Verify`.
- Definir estratégia de sistema visual (`DESIGN.md` + `ui-ux-pro-max`) e acessibilidade WCAG 2.1 AA na Fase 4 (`PQ-06`), além da escolha/registro do domínio próprio (`PQ-04`) e ativação das contas/alertas AWS Always Free e Cloudflare R2 na Fase 7.
