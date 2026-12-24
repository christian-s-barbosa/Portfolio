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
- Fase 1 — Levantamento de Requisitos concluída, auditada em 3 rodadas de subagentes e validada no gate humano (`doc/vault/engenharia-software/01-requisitos.md` + `01-insumo-entrevista.md`).
- Índice de perguntas em aberto atualizado em `doc/vault/engenharia-software/00-perguntas-em-aberto.md` (`PQ-01`–`PQ-03` e `PQ-07`–`PQ-09` resolvidas; `PQ-10` aberta para início da Fase 2; `PQ-04`–`PQ-06` adiadas para Fases 3, 4 e 7).

## Em andamento
- Fase 2 — Especificação (iniciando a partir da Fase 1 validada e `PQ-10`).

## Próximo
- Fechar `PQ-10` e produzir a **Fase 2 — Especificação** (`doc/vault/engenharia-software/02-especificacao.md`): fluxos de UX, wireframes textuais, contratos de validação e critérios de aceite testáveis.

## Riscos / pendências
- Manter controlado o escopo do painel administrativo definido em `PQ-01`, `PQ-03` e `PQ-09` (projetos, CV em PDF, caixa de entrada com lida/excluir, preview de rascunho e exportação manual) para preservar a entrega enxuta do MVP.
- Validar na Fase 3 a topologia híbrida US$ 0,00/mês (`PQ-05` e `PQ-07`: núcleo AWS Always Free + DNS no registrador e serviços auxiliares gratuitos permanentes) compatível com SEO no carregamento inicial (`RNF-02`).
- Definir estratégia de sistema visual (`DESIGN.md` + `ui-ux-pro-max`) e acessibilidade WCAG 2.1 AA antes da implementação (`PQ-06`).
