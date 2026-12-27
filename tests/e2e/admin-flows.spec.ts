import { expect, test } from '@playwright/test';
import {
  assertNoHorizontalOverflow,
  assertWcag21AA,
  attachCspViolationListener,
  E2E_ADMIN_EMAIL,
  E2E_ADMIN_PASSWORD,
  loginAsAdmin,
} from './helpers';

test.describe('Painel /admin E2E: Auth, WCAG AA, CSP, EX-12, EX-02 e Preview', () => {
  test('redireciona /admin sem sessão para /admin/login, autentica, passa WCAG AA (360px/1440px Light/Dark) e testa todas as abas', async ({
    page,
  }) => {
    const csp = await attachCspViolationListener(page);

    // 1. Acesso não autenticado redireciona para /admin/login
    await page.goto('/admin');
    await page.waitForURL('**/admin/login');

    // 2. Login real com scrypt -> cookie HttpOnly Path=/admin -> /admin
    await loginAsAdmin(page);

    // 3. Auditoria WCAG 2.1 AA + overflow no painel autenticado (360px e 1440px, Light e Dark)
    for (const variant of [
      { theme: 'light' as const, width: 360, height: 800 },
      { theme: 'dark' as const, width: 360, height: 800 },
      { theme: 'light' as const, width: 1440, height: 900 },
      { theme: 'dark' as const, width: 1440, height: 900 },
    ]) {
      await page.setViewportSize({ width: variant.width, height: variant.height });
      await page.evaluate((theme) => {
        window.localStorage.setItem('portfolio:theme', theme);
      }, variant.theme);
      await page.reload({ waitUntil: 'networkidle' });
      const label = `/admin [${variant.theme} ${variant.width}px]`;
      await assertNoHorizontalOverflow(page, label);
      await assertWcag21AA(page, label);
    }

    // 4. Navega pelas abas: CV, Mensagens (com aviso emailDeliveryStatus failed) e Backup
    await page.getByRole('tab', { name: 'CV' }).click();
    await expect(page.getByText('curriculo-christian-barbosa.pdf')).toBeVisible();

    await page.getByRole('tab', { name: /Mensagens/ }).click();
    await expect(page.getByText('Ana Souza')).toBeVisible();
    await expect(page.getByText('Não lida', { exact: true })).toBeVisible();
    await expect(page.getByText(/Aviso de entrega de e-mail/)).toBeVisible();

    await page.getByRole('tab', { name: 'Backup' }).click();
    await expect(page.getByRole('button', { name: 'Exportar JSON v1.0' })).toBeVisible();

    // 5. Preview autenticado de rascunho (RB-02 no público, visível no /admin)
    await page.goto('/admin/projetos/01J0000000000000000000E2E3/preview', {
      waitUntil: 'networkidle',
    });
    await expect(page.getByText(/Pré-visualização administrativa \(Rascunho\)/)).toBeVisible();
    await expect(page.locator('pre.shiki')).toHaveCount(1);
    await assertWcag21AA(page, '/admin/projetos/:id/preview');

    csp.assertZeroViolations();
  });

  test('Editor de projeto: guarda de alterações não salvas (EX-12), preservação de rascunho em 401 (EX-02) e logout', async ({
    page,
  }) => {
    const csp = await attachCspViolationListener(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    await loginAsAdmin(page);

    // Abre editor do projeto em rascunho
    const editButtons = page.getByRole('button', { name: 'Editar' });
    await editButtons.first().click();
    await expect(page.getByRole('heading', { name: 'Editar Projeto' })).toBeVisible();

    // Altera título -> ativa indicador de alterações não salvas (EX-12)
    const titleInput = page.getByLabel('Título *');
    const updatedTitle = `Título Editado Preservado E2E ${Date.now()}`;
    await titleInput.fill(updatedTitle);
    await expect(page.getByText('Alterações não salvas', { exact: true })).toBeVisible();

    // Tenta trocar de aba -> ConfirmDialog abre com foco inicial em "Continuar editando"
    await page.getByRole('tab', { name: 'CV' }).click();
    const confirmDialog = page.getByRole('alertdialog');
    await expect(confirmDialog).toBeVisible();
    const keepEditingBtn = confirmDialog.getByRole('button', { name: 'Continuar editando' });
    await expect(keepEditingBtn).toBeFocused();
    await keepEditingBtn.click();
    await expect(confirmDialog).toBeHidden();
    await expect(titleInput).toHaveValue(updatedTitle);

    // Simula 401 SESSION_EXPIRED em PATCH (EX-02): modal de reautenticação inline preserva o texto
    let interceptOnce = true;
    await page.route('**/admin/api/projects/*', async (route) => {
      if (route.request().method() === 'PATCH' && interceptOnce) {
        interceptOnce = false;
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { code: 'SESSION_EXPIRED', message: 'Sessão expirada.' },
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    const reauthDialog = page.getByRole('dialog', {
      name: /Sessão expirada/,
    });
    await expect(reauthDialog).toBeVisible();

    // Reautentica inline sem perder o texto digitado
    await reauthDialog.getByLabel('E-mail').fill(E2E_ADMIN_EMAIL);
    await reauthDialog.getByLabel('Senha').fill(E2E_ADMIN_PASSWORD);
    await reauthDialog.getByRole('button', { name: 'Reautenticar' }).click();
    await expect(reauthDialog).toBeHidden();

    // Texto editado permanece intacto e salva com sucesso
    await expect(titleInput).toHaveValue(updatedTitle);
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo com sucesso.')).toBeVisible();

    // Logout limpa cookie e redireciona para /admin/login
    await page.getByRole('button', { name: 'Sair' }).click();
    await page.waitForURL('**/admin/login');
    await page.goto('/admin');
    await page.waitForURL('**/admin/login');

    csp.assertZeroViolations();
  });
});
