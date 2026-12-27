import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const E2E_ADMIN_EMAIL = 'owner@e2e.test';
export const E2E_ADMIN_PASSWORD = 'E2eTestPassword#2026!';

export interface CspTracker {
  readonly violations: string[];
  assertZeroViolations: () => void;
}

/**
 * Registra listener de `securitypolicyviolation` antes de qualquer script da página
 * para provar 0 violações reais de CSP em runtime no Chromium.
 */
export async function attachCspViolationListener(page: Page): Promise<CspTracker> {
  const violations: string[] = [];

  await page.exposeFunction('__reportCspViolation', (detail: string) => {
    violations.push(detail);
  });

  await page.addInitScript(() => {
    window.addEventListener('securitypolicyviolation', (event) => {
      const report = `${event.violatedDirective} blocked=${event.blockedURI || 'inline'} src=${event.sourceFile || 'doc'}`;
      const reporter = (window as unknown as { __reportCspViolation?: (msg: string) => void })
        .__reportCspViolation;
      reporter?.(report);
    });
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Content Security Policy/i.test(msg.text())) {
      violations.push(`console: ${msg.text()}`);
    }
  });

  return {
    violations,
    assertZeroViolations() {
      expect(violations, `Violações de CSP detectadas: ${violations.join(' | ')}`).toEqual([]);
    },
  };
}

/**
 * Intercepta o script externo do Cloudflare Turnstile para execução 100% offline/determinística
 * sem gerar erro de rede ou violação de CSP.
 */
export async function mockTurnstileRoute(page: Page, token = 'e2e-pass-token'): Promise<void> {
  await page.route('https://challenges.cloudflare.com/turnstile/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/javascript; charset=utf-8',
      body: `
        window.turnstile = {
          render(container, options) {
            container.setAttribute('data-turnstile-mocked', options.theme || 'light');
            setTimeout(() => options.callback && options.callback(${JSON.stringify(token)}), 10);
            return 'mock-widget-id';
          },
          reset() {},
          remove() {}
        };
      `,
    });
  });
}

export async function assertNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Overflow horizontal detectado em ${label}: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`,
  ).toBeLessThanOrEqual(metrics.clientWidth);
}

export async function assertWcag21AA(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const summary = results.violations.map(
    (v) => `[${v.impact ?? 'unknown'}] ${v.id}: ${v.help} (${v.nodes.length} nós)`,
  );

  expect(
    results.violations,
    `Violações WCAG 2.1 AA em ${label}:\n${summary.join('\n')}`,
  ).toEqual([]);
}

export async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto('/admin/login');
  await page.getByLabel('E-mail').fill(E2E_ADMIN_EMAIL);
  await page.getByLabel('Senha').fill(E2E_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar no painel' }).click();
  await page.waitForURL('**/admin');
  await expect(page.getByRole('heading', { name: 'Projetos' })).toBeVisible();
}
