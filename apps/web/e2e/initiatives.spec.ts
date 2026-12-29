import { expect, type Page, test } from '@playwright/test';
import { skipWithoutData } from './helpers/data';

const rows = (page: Page) => page.getByRole('list', { name: 'Iniciativas' }).getByRole('listitem');
const toggles = (page: Page) => rows(page).getByRole('heading', { level: 2 }).getByRole('button');

test.describe('Initiatives', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/initiatives');
    await skipWithoutData(toggles(page).first());
  });

  test('the title filter ignores accents and lives in the address', async ({ page }) => {
    const all = await page.getByText(/^\d+ iniciativas?$/).innerText();

    await page.getByLabel('Palavras do título').fill('habitacao');
    await expect(page).toHaveURL(/\?q=habitacao$/);
    await expect(page.getByText(/^\d+ iniciativas?$/)).not.toHaveText(all);

    await page.reload();
    await expect(page.getByLabel('Palavras do título')).toHaveValue('habitacao');

    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(page).toHaveURL(/\/initiatives$/);
    await expect(page.getByText(/^\d+ iniciativas?$/)).toHaveText(all);
  });

  test('the phase filter only leaves initiatives in that phase', async ({ page }) => {
    const phase = page.getByLabel('Última fase');
    const name = (await phase.locator('option').nth(1).innerText()).trim();
    await phase.selectOption({ index: 1 });

    await expect(page).toHaveURL(/fase=/);
    await expect(toggles(page).first()).toBeVisible();
    for (const row of await rows(page).all()) await expect(row).toContainText(name);
  });

  test('says so when nothing matches', async ({ page }) => {
    await page.getByLabel('Palavras do título').fill('zzzzqqqq');
    await expect(page.getByText('Não há iniciativas com esses critérios.')).toBeVisible();
  });

  test('a row opens and closes with the keyboard', async ({ page }) => {
    const first = toggles(page).first();
    await expect(first).toHaveAttribute('aria-expanded', 'false');

    await first.focus();
    await page.keyboard.press('Enter');
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('heading', { name: 'Progresso no tempo' })).toBeVisible();

    await page.keyboard.press('Enter');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
  });

  test('each row leads to its own page', async ({ page }) => {
    const title = (await toggles(page).first().innerText()).trim();
    await rows(page)
      .first()
      .getByRole('link', { name: /^Detalhes/ })
      .click();

    await expect(page).toHaveURL(/\/initiatives\/[^/]+\/details$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(title.slice(0, 40));
  });
});
