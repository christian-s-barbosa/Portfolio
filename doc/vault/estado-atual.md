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
- **Fase 5 — Desenvolvimento (`F5.1`–`F5.5`)** 100% concluída, validada e na `main`: fundação Astro 7 SSR, camada `domain/`, adaptadores `infrastructure/` + casos de uso + middlewares HTTP, rotas públicas SSR + `ContactFormIsland` + SEO e painel `/admin` completo (`doc/vault/engenharia-software/05-desenvolvimento.md`).
- **Fase 6 — Testes de Qualidade** concluída e validada na branch `feat/fase-06-testes-qualidade` (aguardando commit/merge; `doc/vault/engenharia-software/06-testes-qualidade.md`): suíte Playwright + `@axe-core/playwright` integrada ao CI (`.github/workflows/ci.yml`) com harness `E2E_IN_MEMORY_MODE=1` e CSP real ativa; `112/112` testes Vitest + `10/10` testes E2E (`0` violações WCAG 2.1 AA em Light/Dark `360px`–`1440px`, `0` violações CSP em runtime, `0` overflow horizontal, `0` vulnerabilidades `npm audit`, `0` achados `security:scan`); 2 defeitos reais de produção corrigidos (`Q6-01` `tabindex="0"` em `<pre class="shiki">` e `Q6-02` eliminação de Zod JIT no bundle client-side do `ContactFormIsland`).

## Em andamento
- Versionamento do fechamento da **Fase 6 — Testes de Qualidade** na branch `feat/fase-06-testes-qualidade`.

## Próximo
- Commitar e mergear a **Fase 6** (`feat/fase-06-testes-qualidade` → `main`) e iniciar a **Fase 7 — Implementação/Deploy** (OpenTofu IaC AWS Always Free + Cloudflare DNS/R2/Turnstile + Resend + `scripts/bootstrap-owner.ts` + definição do domínio `PQ-04`).

## Riscos / pendências
- Manter disciplina de custo US$ 0,00/mês permanente durante a Fase 7 (garantir ZIP Lambda < 50 MB, DynamoDB Provisioned 20/20 RCU/WCU, SSM 1 parâmetro, AWS Budgets `US$ 0,01` e zero recursos fora do Always Free).
- Escolha/registro do domínio próprio (`PQ-04`) e ativação das contas/chaves reais na AWS, Cloudflare (DNS/R2/Turnstile), Resend e monitor uptime gratuito na Fase 7.
