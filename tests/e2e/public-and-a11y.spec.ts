import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, assertWcag21AA } from './helpers';

const PUBLIC_ROUTES = [
  '/Portfolio/',
  '/Portfolio/projetos',
  '/Portfolio/projetos/portal-operacoes-fullstack',
  '/Portfolio/projetos/pipeline-previsao-demanda-dados',
  '/Portfolio/projetos/orquestrador-rpa-conciliacao',
  '/Portfolio/rota-404-inexistente',
] as const;

const MATRIX = [
  { theme: 'light' as const, width: 360, height: 800 },
  { theme: 'dark' as const, width: 360, height: 800 },
  { theme: 'light' as const, width: 1440, height: 900 },
  { theme: 'dark' as const, width: 1440, height: 900 },
] as const;

test.describe('Auditoria automatizada WCAG 2.1 AA, assets e responsividade (GitHub Pages /Portfolio)', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`rota ${route} passa WCAG 2.1 AA (axe-core), 0 assets quebrados e 0 overflow em Light/Dark (360px e 1440px)`, async ({
      page,
    }) => {
      const externalFontRequests: string[] = [];
      const failedAssetRequests: string[] = [];

      page.on('request', (req) => {
        if (/fonts\.(?:googleapis|gstatic)\.com/i.test(req.url())) {
          externalFontRequests.push(req.url());
        }
      });

      page.on('response', (res) => {
        const url = res.url();
        if (
          res.status() >= 400 &&
          !url.endsWith('/rota-404-inexistente')
        ) {
          failedAssetRequests.push(`${res.status()} ${url}`);
        }
      });

      await page.goto(route, { waitUntil: 'networkidle' });

      for (const variant of MATRIX) {
        await page.setViewportSize({ width: variant.width, height: variant.height });
        await page.evaluate((theme) => {
          window.localStorage.setItem('portfolio:theme', theme);
        }, variant.theme);
        const response = await page.reload({ waitUntil: 'networkidle' });

        if (route === '/Portfolio/rota-404-inexistente') {
          expect(response?.status()).toBe(404);
        } else {
          expect(response?.status()).toBe(200);
        }

        await expect(page.locator('html')).toHaveAttribute('data-theme', variant.theme);

        const label = `${route} [${variant.theme} ${variant.width}px]`;
        await assertNoHorizontalOverflow(page, label);
        await assertWcag21AA(page, label);
      }

      expect(externalFontRequests).toEqual([]);
      expect(failedAssetRequests).toEqual([]);
    });
  }
});

test.describe('Fluxos públicos E2E e SEO estático', () => {
  test('Home (/Portfolio/): tema Dark/Light persiste após reload, menu mobile 360px fecha com Escape e copiar e-mail', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/Portfolio/', { waitUntil: 'networkidle' });

    await page.evaluate(() => {
      window.localStorage.setItem('portfolio:theme', 'light');
      document.documentElement.dataset.theme = 'light';
    });

    const themeBtn = page.locator('[data-theme-toggle]');
    await themeBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    const menuBtn = page.locator('[data-mobile-menu-toggle]');
    await expect(menuBtn).toBeVisible();
    await menuBtn.click();
    await expect(page.locator('#mobile-nav-drawer')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-nav-drawer')).toBeHidden();
    await expect(menuBtn).toBeFocused();

    const copyEmailBtn = page.locator('[data-copy-email]');
    await copyEmailBtn.scrollIntoViewIfNeeded();
    await copyEmailBtn.click();
    await expect(page.locator('[data-copy-email-status]')).not.toHaveText('');
  });

  test('Catálogo (/Portfolio/projetos), filtro por área, Estudo de Caso e sitemap/robots', async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/Portfolio/projetos', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('[data-project-card]')).toHaveCount(3);

    await page.getByRole('link', { name: 'Ciência de Dados' }).click();
    await expect(page).toHaveURL(/\/Portfolio\/projetos\?area=dados$/);
    await expect(page.getByRole('link', { name: 'Ciência de Dados' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByText('Pipeline Analítico de Previsão de Demanda')).toBeVisible();
    await expect(page.getByText('Portal Web de Operações e Gestão de Fluxos')).toBeHidden();

    // Estudo de caso publicado: Shiki sem style=""
    await page.goto('/Portfolio/projetos/portal-operacoes-fullstack', {
      waitUntil: 'networkidle',
    });
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('pre.shiki')).toHaveCount(1);
    await expect(page.locator('pre.shiki [style]')).toHaveCount(0);

    // sitemap.xml e robots.txt gerados estaticamente
    const sitemapRes = await request.get('/Portfolio/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('/Portfolio/projetos/portal-operacoes-fullstack');

    const robotsRes = await request.get('/Portfolio/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsTxt = await robotsRes.text();
    expect(robotsTxt).toContain('Sitemap:');
    expect(robotsTxt).toContain('/Portfolio/sitemap.xml');
  });
});
