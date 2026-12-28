---
fase: 7
titulo: Implementação e Deploy (GitHub Pages)
data: 2026-12-28
status: validado
---

# Fase 7 — Implementação e Deploy (GitHub Pages — Custo R$ 0,00)

> **Status:** validado
> **Fase:** 7 de 8
> **Spec:** [[f7-github-pages-static]] · **Contratos:** [[06-testes-qualidade]] · [[DESIGN]]

---

## Decisão de Deploy (Pivot para R$ 0,00 Absoluto)

Na entrada da Fase 7, priorizou-se **custo R$ 0,00 absoluto** (sem anuidade de domínio próprio e sem cartão de crédito em provedores cloud). O projeto foi adaptado na `main` para **Astro SSG (`output: 'static'`)** publicado no **GitHub Pages** em:

- **URL pública:** `https://christian-s-barbosa.github.io/Portfolio/`
- **Gestão de conteúdo:** arquivos Markdown em `src/data/projects/*.md`, perfil em `src/domain/content/profileContent.ts` e CV opcional em `public/cv.pdf`.
- **Contato:** canais diretos (LinkedIn, GitHub e e-mail com botão copiar), sem dependência externa.
- **Preservação histórica:** a arquitetura full-stack completa (AWS Lambda + DynamoDB + R2 + OpenTofu + painel `/admin`) permanece preservada na branch `feat/fase-07-deploy-iac`.

---

## Como Ativar o GitHub Pages no Repositório (1 única vez)

1. Faça o merge/push da branch para a `main` no GitHub (`christian-s-barbosa/Portfolio`).
2. Abra o repositório no GitHub: **Settings → Pages**.
3. Em **Build and deployment → Source**, selecione **GitHub Actions**.
4. Vá na aba **Actions**, confirme que o workflow **Deploy GitHub Pages** terminou verde (ou clique em **Run workflow**).
5. Acesse `https://christian-s-barbosa.github.io/Portfolio/`.

---

## Como Atualizar o Portfólio Depois de No Ar

- **Editar bio, trajetória, habilidades ou e-mail/links:** edite `src/domain/content/profileContent.ts`.
- **Adicionar ou editar projetos:** crie/edite arquivos `.md` em `src/data/projects/` (use `status: draft` para ocultar ou `status: published` para publicar).
- **Adicionar ou atualizar CV em PDF:** salve o arquivo em `public/cv.pdf` (o botão "Baixar CV" aparece automaticamente com o tamanho do arquivo).
- **Publicar:** faça `git add`, `git commit` e `git push` para a `main` — o GitHub Actions reconstrói e publica sozinho em ~1 minuto.

---

## Definição de pronto (Fase 7 — GitHub Pages)
- [x] Build estático `dist/` com `base: '/Portfolio'` validado (`index.html`, `/projetos`, `/projetos/:slug`, `404.html`, `sitemap.xml`, `robots.txt`)
- [x] Workflow `.github/workflows/pages.yml` configurado com `actions/deploy-pages`
- [x] Gates completos (build, typecheck, lint, Vitest, Playwright + `axe-core` WCAG 2.1 AA, `security:scan`) passando 100%
- [x] Versão AWS/Admin preservada na branch `feat/fase-07-deploy-iac`

## Navegação
← Anterior: [[06-testes-qualidade]] · → Próxima: [[08-manutencao]]
