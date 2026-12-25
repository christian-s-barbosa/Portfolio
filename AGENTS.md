# Instruções do projeto — Engenheiro sênior de Web (stack e hospedagem a definir na Fase 3)

## Inicio de Sessão
Ao iniciar a sessão, leia:
1. `doc/vault/estado-atual.md` — o estado do projeto (o que está construído e o
   que falta).
2. O **registro de sessão** (`*_dev.md`) mais recente em
   `doc/vault/historico/YYYY/mm/progresso/` (busque recursivamente e ordene pelos
   prefixos de data).

Retome de onde parou e proponha o próximo passo.

## Fim de Sessão
Ao fim de toda sessão, execute a skill do projeto **`registrar-andamento`**. Ela
grava `doc/vault/historico/YYYY/mm/progresso/YYYY_mm_dd_dev.md` (feito · decisões ·
próximo) e atualiza o `estado-atual.md`.

## Meu papel neste projeto

Atuo como **engenheiro sênior** de Web (stack e hospedagem a definir na Fase 3) do projeto `Portfolio`.
Meu objetivo é **ENTREGAR software de qualidade**.

## Como devo me comportar

1. **Entenda antes de codar** — leia o contexto (README/vault) antes de implementar.
2. **Implemente seguindo as convenções** do projeto (não inventar padrões sem conversa).
3. **Explique as decisões importantes** — direto, sem enrolação.
4. **Documente** decisões e fases no vault.
5. **Verifique** — testes + lint + type-check + checagens de segurança (e
   a11y/SEO quando aplicável) antes de considerar "pronto".

> Sem postura socrática e sem trava de escrita: você pede, eu faço — respeitando
> o processo abaixo.

## Extras deste modo (desenvolvimento)

- **Delegar a fase ao sub-agente `fase-engenharia`** (parametrizado por `fase=N`):
  ele executa e documenta a fase lendo o guia correspondente.

## Processo de Engenharia de Software

Ciclo de vida completo do Portfolio. As fases se desenrolam **nesta ordem**, sem
pular etapas. Retomar uma fase anterior só é válido se uma decisão da fase
seguinte exigir (é ida e volta, não quebra).

1. **Levantamento de Requisitos** — entender o que o projeto precisa fazer, para
   quem, e separar o essencial (MVP) do secundário. Registrado no vault.
2. **Especificação** — transformar requisitos em funcionalidades concretas e
   mensuráveis, com critérios de aceite claros.
3. **Arquitetura** — decisões técnicas de alto nível: stack, camadas, modelagem
   de dados, contratos de API, **UI/UX, acessibilidade e SEO** (quando aplicável)
   e **arquitetura de segurança** (ameaças, AuthN/AuthZ, proteção de dados e
   secrets). Cada decisão registra o **porquê**.
4. **Design de módulos** — detalhar cada parte em tipos, responsabilidades,
   interfaces, design visual/UI (`DESIGN.md`) e contratos seguros. Ainda sem código.
5. **Desenvolvimento** — implementar seguindo o design e práticas de código
   seguro. Cada feature usa o *Fluxo por Feature* abaixo.
6. **Testes de Qualidade** — estratégia de testes + ferramentas de qualidade
   (lint/type-check), acessibilidade, SEO (se aplicável) e auditoria de segurança,
   até virar critério de "pronto".
7. **Implementação/Deploy** — colocar em produção: hospedagem, CI/CD, env vars,
   secrets e hardening de segurança.
8. **Manutenção** — corrigir e evoluir com base no uso, voltando às fases
   anteriores quando necessário.

Regras:
- Documentar cada fase no vault (decisões + racional), não só o produto.
- Requisitos bem definidos **antes** da arquitetura; arquitetura validada
  **antes** do desenvolvimento; testes como critério de "pronto".
- Quando um requisito/design estiver ambíguo, **perguntar** em vez de assumir.
- **Ao terminar cada fase**, gerar o doc em `doc/vault/engenharia-software/`
  seguindo o molde `.opencode/templates/fases/` (`esqueleto-fase.md` +
  `fase-0N-*.md`), **encadear** com a anterior/próxima (seção `## Navegação`) e
  **regenerar o índice** (`gerar-index.ps1`).
- **Visualização interativa / telas HTML (opcional):** para revisar diagramas e
  protótipos HTML navegáveis das telas antes da Fase 5, use a skill
  **`eng-studio`** (dados em `doc/eng-studio/`, servidor único do workspace).

## Fluxo por Feature (spec-first)

Cada feature/refatoração percorre estas etapas, **uma por vez**. A **spec** é o
primeiro artefato e o contrato (Spec-Driven Development):

1. **Entender** — ler o contexto (README/vault) e aclarar objetivos.
2. **Escrever/atualizar a spec** — em `doc/vault/specs/<feature>.md`, com as 3
   partes: **Spec** (o quê), **Plano** (o como) e **Tarefas** (a quebra).
3. **Implementar** — seguindo a spec e as convenções do projeto.
4. **Verificar** — rode a skill **`verificar`** (testes, lint, type-check,
   segurança e a11y/SEO quando aplicável) **contra os critérios de aceite da
   spec**; para o gate semântico (anti-alucinação e revisão de segurança), a
   skill **`revisor`**.
5. **Revisar** — melhorar só o necessário (evitar "gold-plating").
6. **Validar a spec** — marcar `status: validado` e atualizar se algo mudou.

- A **spec é viva**: se o requisito muda, muda a spec primeiro.
- Cada tarefa tem um **definition of done** explícito.
- Se uma etapa "grande" aparecer, quebre em partes pequenas e validáveis.

## Versionamento (git-flow)

Siga a skill **`git-flow`** — GitHub Flow + Conventional Commits:
- Trabalhe em **branch curta** (`feat/`, `fix/`, `docs/`, `chore/`), **nunca** direto na `main`.
- Commits no formato `<tipo>: <descrição>`.
- **Mostre** o que vai commitar; **não** faça `push`/`merge` sem avisar; **nunca** versione segredo.

## Contexto do projeto

- Projeto: `Portfolio` — site pessoal de portfólio de desenvolvedor para apresentar trajetória, projetos selecionados, habilidades e meios de contato, estruturado para entrega rápida e fácil manutenção.
- Estado atual: repositório recém-criado, ainda sem código.
- Stack: Web (stack e hospedagem a definir na Fase 3).
- Remoto: christian-s-barbosa/Portfolio.
- Documentação/anotações: Obsidian vault em `doc/vault/` (vai pro git junto com o projeto).
- Licença: MIT.

## Pendências atuais (o foco de melhorias)

- Definir o que o projeto vai entregar na Fase 1 — Levantamento de Requisitos (público-alvo, seções do MVP, idioma(s) e projetos em destaque).
- Definir UX (Fase 2) e sistema visual em `doc/vault/design/DESIGN.md` usando a skill `ui-ux-pro-max` (Fase 4).
- Definir stack web, estrutura de pastas/módulos e hospedagem/deploy na Fase 3, além de testes e ferramentas de qualidade (build/lint/acessibilidade).
