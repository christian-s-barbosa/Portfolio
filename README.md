# Portfolio

Portfólio pessoal estático de desenvolvedor (**Full-Stack · Ciência de Dados · RPA**) construído com **Astro SSG + Tailwind CSS + TypeScript**, hospedado gratuitamente no **GitHub Pages** (`R$ 0,00`, zero trackers, WCAG 2.1 AA, tema Dark + Light).

- **Site no ar:** `https://christian-s-barbosa.github.io/Portfolio/`

## Como atualizar o conteúdo

1. **Bio, trajetória, habilidades, LinkedIn, GitHub e e-mail:**
   - Edite [`src/domain/content/profileContent.ts`](src/domain/content/profileContent.ts).
2. **Projetos / Estudos de caso:**
   - Crie ou edite arquivos `.md` em [`src/data/projects/`](src/data/projects/).
   - Use `status: published` para publicar ou `status: draft` para manter oculto.
   - Coloque imagens de capa em [`public/images/projects/`](public/images/projects/).
3. **Currículo em PDF (opcional):**
   - Salve seu PDF em `public/cv.pdf`. O botão **Baixar CV** aparece automaticamente no site com o tamanho do arquivo.
4. **Publicar alterações:**
   - Faça `git commit` e `git push` para a branch `main` — o GitHub Actions publica automaticamente no GitHub Pages em ~1 minuto.

## Comandos locais

```powershell
npm install
npm run dev          # abre localmente em http://localhost:4321/Portfolio/
npm run build        # gera o site estático em dist/
npm run typecheck    # Astro check + TypeScript strict
npm run lint         # ESLint + fronteiras de camadas
npm run test         # testes unitários (Vitest)
npm run test:e2e     # E2E + auditoria WCAG 2.1 AA (Playwright + axe-core)
npm run security:scan
```

## Documentação e histórico

- Documentação de engenharia, specs e design visual: [`doc/vault/`](doc/vault/).
- A versão full-stack alternativa (AWS Lambda + DynamoDB + R2 + OpenTofu + painel `/admin`) está preservada na branch `feat/fase-07-deploy-iac`.

## Licença

MIT — veja [`LICENSE`](LICENSE).
