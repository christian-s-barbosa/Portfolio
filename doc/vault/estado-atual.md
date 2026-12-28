---
tipo: estado-atual
escopo: projeto
projeto: Portfolio
atualizado: 2026-12-28
---

# Estado atual — Portfolio

> Estado do **projeto** (o que está construído e o que falta). Atualizado ao fim
> de cada sessão pela skill `registrar-andamento`.

## Construído
- Esqueleto inicial do projeto (`AGENTS.md`, `.opencode/`, vault Obsidian em `doc/vault/`, `README.md`, `LICENSE`, `.gitignore`).
- Fases 1 a 6 concluídas, validadas e documentadas (`01-requisitos.md` → `06-testes-qualidade.md`, `DESIGN.md`, specs `f5-1` a `f5-5`).
- Versão full-stack com AWS Always Free + OpenTofu + painel `/admin` preservada integralmente na branch `feat/fase-07-deploy-iac`.
- **Fase 7 — Implementação/Deploy (GitHub Pages — R$ 0,00 absoluto)** implementada na branch `feat/github-pages-static` (`doc/vault/specs/f7-github-pages-static.md` e `doc/vault/engenharia-software/07-deploy.md`):
  - Astro SSG (`output: 'static'`, `site: https://christian-s-barbosa.github.io`, `base: /Portfolio`), helper `withBase()`, zero servidor e zero React runtime.
  - Gestão de projetos via arquivos Markdown em `src/data/projects/*.md` (3 estudos de caso iniciais + capas SVG em `public/images/projects/`) e detecção automática de `public/cv.pdf`.
  - Catálogo `/projetos` com filtro por área client-side acessível e contato direto (LinkedIn, GitHub, e-mail + copiar).
  - Workflows `.github/workflows/pages.yml` (deploy automático no GitHub Pages) e `.github/workflows/ci.yml` atualizados.

## Em andamento
- Validação completa (build, typecheck, lint, Vitest, Playwright + `axe-core` WCAG 2.1 AA, `security:scan`), merge `feat/github-pages-static` → `main` e ativação do GitHub Pages (Source: GitHub Actions).

## Próximo
- Mergear `feat/github-pages-static` na `main`, fazer `git push` e ativar **Settings → Pages → Source: GitHub Actions** no GitHub para colocar `https://christian-s-barbosa.github.io/Portfolio/` no ar.
- Depois no ar: personalizar `src/domain/content/profileContent.ts`, os projetos em `src/data/projects/` e (opcionalmente) adicionar `public/cv.pdf`.

## Riscos / pendências
- Substituir os 3 projetos de exemplo em `src/data/projects/` e o e-mail `contato@christianbarbosa.dev` em `src/domain/content/profileContent.ts` pelos dados reais do proprietário quando desejar.
