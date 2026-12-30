/** The two comparison pages: pick two, read them side by side, share the address. */
import { expect, type Page, test } from '@playwright/test';

const PAGES = [
  {
    name: 'districts',
    path: '/distritos/comparar',
    first: /primeiro círculo/i,
    second: /segundo círculo/i,
  },
  {
    name: 'parties',
    path: '/partidos/comparar',
    first: /primeiro partido/i,
    second: /segundo partido/i,
  },
];

/** Values of a picker, without the placeholder. Empty when there is no data. */
async function open(page: Page, path: string, first: RegExp): Promise<string[]> {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  const picker = page.getByLabel(first);
  if ((await picker.count()) === 0) return [];
  return picker
    .locator('option')
    .evaluateAll((options) =>
      options.map((o) => (o as HTMLOptionElement).value).filter((value) => value !== '')
    );
}

for (const { name, path, first, second } of PAGES) {
  test.describe(`Comparison of ${name}`, () => {
    test('shows the figures of both sides, and no winner', async ({ page }) => {
      const values = await open(page, path, first);
      test.skip(values.length < 2, 'No data');

      await page.getByLabel(first).selectOption(values[0]);
      await page.getByLabel(second).selectOption(values[1]);

      await expect(page.getByRole('heading', { name: /indicadores lado a lado/i })).toBeVisible();
      await expect(page.getByTestId('comparison-note')).toContainText('sem vencedor');
      await expect(page.locator('text=/venceu|Empate|Resultado final/i')).toHaveCount(0);
    });

    test('does not offer the same one twice', async ({ page }) => {
      const values = await open(page, path, first);
      test.skip(values.length < 2, 'No data');

      await page.getByLabel(first).selectOption(values[0]);
      await expect(page.getByLabel(second).locator(`option[value="${values[0]}"]`)).toHaveCount(0);
    });

    test('keeps the comparison in the address, and clears it', async ({ page }) => {
      const values = await open(page, path, first);
      test.skip(values.length < 2, 'No data');

      await page.goto(`${path}?a=${values[0]}&b=${values[1]}`);
      await expect(page.getByTestId('comparison-note')).toBeVisible();
      await expect(page.getByLabel(first)).toHaveValue(values[0]);

      await page.getByRole('button', { name: /limpar escolhas/i }).click();
      await expect(page.getByTestId('comparison-note')).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    });
  });
}
