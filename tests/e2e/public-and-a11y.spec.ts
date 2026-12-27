import { expect, test } from '@playwright/test';
import {
  assertNoHorizontalOverflow,
  assertWcag21AA,
  attachCspViolationListener,
  mockTurnstileRoute,
} from './helpers';

const PUBLIC_AND_AUTH_ROUTES = [
  '/',
  '/projetos',
  '/projetos/orquestrador-rpa-vagas',
  '/rota-404-inexistente',
  '/admin/login',
  '/admin/recuperar',
] as const;

const MATRIX = [
  { theme: 'light' as const, width: 360, height: 800 },
  { theme: 'dark' as const, width: 360, height: 800 },
  { theme: 'light' as const, width: 1440, height: 900 },
  { theme: 'dark' as const, width: 1440, height: 900 },
] as const;

test.describe('Auditoria automatizada WCAG 2.1 AA, CSP runtime e Responsividade (360px–1440px)', () => {
  for (const route of PUBLIC_AND_AUTH_ROUTES) {
    test(`rota ${route} passa WCAG 2.1 AA (axe-core), 0 violações CSP e 0 overflow em Light/Dark (360px e 1440px)`, async ({
      page,
    }) => {
      const csp = await attachCspViolationListener(page);
      await mockTurnstileRoute(page);

      const externalFontRequests: string[] = [];
      page.on('request', (req) => {
        if (/fonts\.(?:googleapis|gstatic)\.com/i.test(req.url())) {
          externalFontRequests.push(req.url());
        }
      });

      await page.goto(route, { waitUntil: 'networkidle' });

      for (const variant of MATRIX) {
        await page.setViewportSize({ width: variant.width, height: variant.height });
        await page.evaluate((theme) => {
          window.localStorage.setItem('portfolio:theme', theme);
        }, variant.theme);
        const response = await page.reload({ waitUntil: 'networkidle' });

        if (route === '/rota-404-inexistente') {
          expect(response?.status()).toBe(404);
        } else {
          expect(response?.status()).toBe(200);
        }

        // Confirma cabeçalho Content-Security-Policy presente em 100% das rotas
        const cspHeader = response?.headers()['content-security-policy'] ?? '';
        expect(cspHeader.length).toBeGreaterThan(20);

        // Confirma tema aplicado antes da pintura
        await expect(page.locator('html')).toHaveAttribute('data-theme', variant.theme);

        const label = `${route} [${variant.theme} ${variant.width}px]`;
        await assertNoHorizontalOverflow(page, label);
        await assertWcag21AA(page, label);
      }

      expect(externalFontRequests).toEqual([]);
      csp.assertZeroViolations();
    });
  }
});

test.describe('Fluxos públicos E2E, SEO e Acessibilidade interativa', () => {
  test('Home (/): tema Dark/Light persiste após reload, menu mobile 360px fecha com Escape, copiar e-mail e formulário de contato', async ({
    page,
  }) => {
    const csp = await attachCspViolationListener(page);
    await mockTurnstileRoute(page, 'e2e-pass-token');
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    // Define light uma única vez (sem addInitScript para não sobrescrever o reload)
    await page.evaluate(() => {
      window.localStorage.setItem('portfolio:theme', 'light');
      document.documentElement.dataset.theme = 'light';
    });

    // Alterna tema para dark e valida persistência após reload (anti-FOUC)
    const themeBtn = page.locator('[data-theme-toggle]');
    await themeBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Menu mobile na Home (360px): abre, fecha com Escape e devolve foco ao botão
    const menuBtn = page.locator('[data-mobile-menu-toggle]');
    await expect(menuBtn).toBeVisible();
    await menuBtn.click();
    await expect(page.locator('#mobile-nav-drawer')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-nav-drawer')).toBeHidden();
    await expect(menuBtn).toBeFocused();

    // Botão condicional de CV aparece porque E2E seed inclui CV
    await expect(page.locator('a[href="/cv"]').first()).toBeVisible();

    // Botão "Copiar e-mail" atualiza região aria-live="polite"
    const copyEmailBtn = page.locator('[data-copy-email]');
    await copyEmailBtn.scrollIntoViewIfNeeded();
    await copyEmailBtn.click();
    await expect(page.locator('[data-copy-email-status]')).not.toHaveText('');

    // Formulário de contato: aguarda hidratação client:visible antes de digitar
    const contactSection = page.locator('#contato');
    await contactSection.scrollIntoViewIfNeeded();
    await expect(page.locator('[data-turnstile-mocked]')).toBeVisible();

    await page.getByLabel('Nome').fill('C');
    await page.getByLabel('E-mail').fill('invalido');
    await page.getByLabel('Mensagem').fill('curta');
    await page.getByRole('button', { name: 'Enviar mensagem' }).click();

    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByLabel('Nome')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Nome')).toHaveValue('C');

    // Preenchimento válido -> 201 Created com Turnstile mockado
    await page.getByLabel('Nome').fill('Visitante E2E');
    await page.getByLabel('E-mail').fill('visitante@empresa.test');
    await page.getByLabel('Mensagem').fill('Mensagem de teste automatizado E2E para validar persistência.');
    await page.getByRole('button', { name: 'Enviar mensagem' }).click();

    await expect(page.getByRole('status')).toContainText('Mensagem recebida com sucesso');
    csp.assertZeroViolations();
  });

  test('Catálogo (/projetos) e Estudo de Caso (/projetos/:slug): filtros, Lightbox <dialog> nativo, isolamento de rascunho e SEO', async ({
    page,
  }) => {
    const csp = await attachCspViolationListener(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    // Catálogo completo + filtro por área
    await page.goto('/projetos', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('astro-island')).toHaveCount(0);

    await page.getByRole('link', { name: 'Ciência de Dados' }).click();
    await page.waitForURL('**/projetos?area=dados');
    await expect(page.getByRole('link', { name: 'Ciência de Dados' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'http://127.0.0.1:4399/projetos',
    );
    await expect(page.getByText('Base de Conhecimento RAG Local')).toBeVisible();
    await expect(page.getByText('Orquestrador de Coleta & Vagas')).toHaveCount(0);

    // Estudo de caso publicado: Shiki sem style="" + Lightbox <dialog> nativo
    await page.goto('/projetos/orquestrador-rpa-vagas', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('astro-island')).toHaveCount(0);
    await expect(page.locator('pre.shiki')).toHaveCount(1);
    await expect(page.locator('pre.shiki [style]')).toHaveCount(0);

    // Lightbox: abre, navega com ArrowRight, fecha com Escape e devolve foco
    const firstGalleryBtn = page.locator('[data-gallery-trigger]').first();
    await firstGalleryBtn.click();
    const dialog = page.locator('[data-gallery-dialog]');
    await expect(dialog).toBeVisible();
    await expect(page.locator('[data-gallery-counter]')).toHaveText('Imagem 1 de 2');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-gallery-counter]')).toHaveText('Imagem 2 de 2');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(firstGalleryBtn).toBeFocused();

    // Rascunho privado não pode vazar na rota pública (RB-02)
    const draftRes = await page.goto('/projetos/rascunho-interno-privado');
    expect(draftRes?.status()).toBe(404);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');

    csp.assertZeroViolations();
  });
});
