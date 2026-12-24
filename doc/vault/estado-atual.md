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
- Fase 1 — Levantamento de Requisitos concluída, auditada em 3 rodadas de subagentes, validada no gate humano e commitada na branch `docs/fase-01-requisitos` (`doc/vault/engenharia-software/01-requisitos.md` + `01-insumo-entrevista.md`).
- Fase 2 — Especificação concluída, aprovada com duplo PASS no gate adversarial e validada no gate humano na branch `docs/fase-02-especificacao` (`doc/vault/engenharia-software/02-especificacao.md` + `02-insumo-especificacao.md`), com `PQ-10` resolvida e `PQ-11` aberta para ajustes finos na Fase 3/4.
- Índice de perguntas em aberto atualizado em `doc/vault/engenharia-software/00-perguntas-em-aberto.md` (`PQ-01`–`PQ-03` e `PQ-07`–`PQ-10` resolvidas; `PQ-04`–`PQ-06` e `PQ-11` adiadas para Fases 3, 4 e 7).

## Em andamento
- Versionamento da conclusão da Fase 2 (`docs/fase-02-especificacao`) e preparação para iniciar a Fase 3 — Arquitetura.

## Próximo
- Commitar a Fase 2 validada na branch `docs/fase-02-especificacao` e avançar para a **Fase 3 — Arquitetura** (`doc/vault/engenharia-software/03-arquitetura.md`, resolvendo `PQ-04`, `PQ-05` e `PQ-11`).

## Riscos / pendências
- Manter controlado o escopo do painel administrativo definido em `PQ-01`, `PQ-03` e `PQ-09` (projetos, CV em PDF, caixa de entrada com lida/excluir, preview de rascunho e exportação manual) para preservar a entrega enxuta do MVP.
- Validar na Fase 3 a topologia híbrida US$ 0,00/mês (`PQ-05` e `PQ-07`: núcleo AWS Always Free + DNS no registrador e serviços auxiliares gratuitos permanentes) compatível com SEO no carregamento inicial (`RNF-02`).
- Definir estratégia de sistema visual (`DESIGN.md` + `ui-ux-pro-max`) e acessibilidade WCAG 2.1 AA antes da implementação (`PQ-06`).
