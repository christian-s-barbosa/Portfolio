---
name: eng-studio
description: Use para abrir, popular ou sincronizar o EngStudio (bancada visual HTML interativa com canvas C4/fluxos/ERD, APIs/DTOs, protótipos de telas HTML, notas e chat ao vivo com a CLI) para qualquer projeto do workspace. Trigger keywords: eng-studio, studio, telas html, protótipo html, wireframe visual, canvas arquitetura, abrir eng-studio.
---

# EngStudio — bancada visual interativa (multi-projeto)

Ferramenta visual única do workspace em `eng-studio/` (raiz do workspace,
sem duplicar o servidor em cada projeto). Complementa os documentos Markdown
do vault (`doc/vault/`) com diagramas interativos, revisão de APIs/DTOs e
protótipos HTML navegáveis das telas.

> **Fonte da verdade:** as decisões validadas e o rigor (`Status`/`Origem`)
> continuam vivendo em `doc/vault/`. O `eng-studio` é a **camada visual e
> interativa** para explorar, prototipar telas HTML e revisar em tempo real.

## Onde ficam os dados por projeto

Cada projeto guarda apenas seus dados em `<projeto>/doc/eng-studio/`:

```
<projeto>/doc/eng-studio/
├── stages.json            # manifesto das etapas ativas, presets e status
├── data/
│   ├── requirements.json  # RF, RNF (incl. Segurança, A11y, SEO), RN e fora de escopo
│   ├── flows.json         # canvas de fluxos principais e de exceção
│   ├── architecture.json  # canvas C4 + ADRs + painéis uxSeo (D-14) e security (D-15)
│   ├── data-model.json    # canvas ERD / tabelas / buckets
│   ├── api-contracts.json # rotas HTTP/SSR/SSE, DTOs e códigos de erro
│   ├── wireframes.json    # mapa de telas (com `htmlFile` opcional -> /screens/*.html)
│   ├── execution.json     # kanban de tarefas e cobertura de testes
│   └── chat.json          # histórico do chat ao vivo navegador ↔ CLI
└── screens/               # protótipos HTML estilizados (ex.: home.html, admin.html)
    └── *.html
```

## Como rodar

1. **Subir o servidor para um projeto específico (a partir da raiz do workspace):**
   ```powershell
   node .\eng-studio\server.js --project <NomeDoProjeto> --port 3737
   ```
   *(Também aceita `--data-dir <caminho>` ou sem flags para abrir o exemplo padrão.)*
2. **Ouvir mensagens do Chat CLI / Notas (opcional):**
   ```powershell
   node .\eng-studio\wait-inbox.js --project <NomeDoProjeto>
   ```
3. **Abrir no navegador:** `http://localhost:3737`.

## Protótipos HTML de telas (`/screens/*.html`) e Vínculos entre Etapas

- Em `data/wireframes.json`, cada nó de tela pode declarar `"htmlFile": "/screens/<tela>.html"`.
- Quando `htmlFile` está presente, a aba **Protótipo Gerado** (e o botão **Abrir aba ↗**) carrega o HTML real
  usando os tokens do `DESIGN.md` do projeto.
- **Navegação ponta a ponta (`/assets/screen-nav.js`):** inclua `<script src="/assets/screen-nav.js"></script>`
  e inicialize `EngScreen.init({ routes: { 'screen-id': '/screens/arquivo.html', ... } })`. Chamar `nav('screen-id', '#ancora')`
  funciona tanto **dentro do modal de preview** (via `postMessage`) quanto **em aba avulsa** (via `location.href`),
  preservando o tema Dark/Light (`?theme=...`) e âncoras `#hash`.
- **Vínculos entre etapas (`links` + `?focus=<id>`):** qualquer nó de canvas (`wireframes`, `flows`, `architecture`,
  `data-model`) ou item de lista (`api-contracts`, `requirements`) pode declarar
  `"links": [{ "stage": "api-contracts", "target": "id-alvo", "label": "Rótulo" }]`.
  Os chips clicáveis abrem `/pages/<stage>.html?focus=<id>`, centralizando e destacando automaticamente o item alvo.
- Sem `htmlFile`, o EngStudio gera automaticamente o wireframe a partir de `blocks`.

## Formatação rica e ritmo por tópicos no Chat CLI e Notas (`assets/md-render.js`)

O Chat CLI (aba lateral + pop-out `/pages/chat.html` + botão **Modo leitura**)
e as Notas convertem Markdown automaticamente para componentes visuais seguros:
- Markdown padrão: títulos (`##`/`###`), **negrito**, *itálico*, `` `código` ``,
  listas, tabelas e blocos ```` ```lang ```` (com botão **Copiar**).
- **Callouts (estilo Obsidian):** `> [!INFO]`, `> [!TIP]`, `> [!DECISION]`,
  `> [!WARNING]`, `> [!CAUTION]`.
- **Seções colapsáveis:** `:::detalhes Título` ... `:::`.
- **Chips clicáveis de nó no canvas:** `[[nodeId|Rótulo]]` (ao clicar, destaca
  e centraliza o nó no canvas, inclusive a partir da janela pop-out).

### Ritmo de conversa por tópicos (obrigatório no Chat CLI)

- **Decompor mensagens grandes em tópicos sequenciais:** mesmo quando o usuário
  enviar uma mensagem longa com vários assuntos, quebre em uma fila curta
  (*Tópico 1 de N*, *Tópico 2 de N*, ...) e **aborde 1 tópico por mensagem**,
  avançando de tempos em tempos conforme o usuário confirmar ou responder.
- **Formato enxuto por mensagem:**
  1. Indicação rápida do tópico (ex.: `### Tópico 1/3 — ...`).
  2. Resumo direto em 1–2 frases + 3–4 bullets curtos (com `[[nodeId|Rótulo]]`).
  3. Detalhes técnicos extensos sempre dentro de `:::detalhes ... :::`.
  4. 1 pergunta curta ou chamada para avançar ao próximo tópico.

## Regras

- Nunca duplicar `server.js`, `assets/` ou `pages/` dentro dos projetos — apenas
  `doc/eng-studio/` vai para o git de cada projeto (exceto `.inbox-signal.json` e `.cli-state.json`).
- Sempre refletir no `doc/vault/` qualquer decisão fechada no navegador antes de validar a fase.
