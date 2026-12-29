import { expect, type Page, test } from '@playwright/test';

const deputies = (page: Page) =>
  page.getByRole('group', { name: 'Deputados', exact: true }).getByRole('option');

async function search(page: Page, text: string) {
  await page.goto('/');
  await page.getByTestId('search-toggle').click();
  const input = page.getByTestId('global-search-input').first();
  await expect(input).toBeFocused();
  await input.fill(text);
  return input;
}

// Issue #44: search results should navigate
test.describe('Global search', () => {
  test('clicking a deputy opens their page', async ({ page }) => {
    await search(page, 'silva');
    await expect(deputies(page).first()).toBeVisible({ timeout: 10_000 });

    await deputies(page).first().click();
    await expect(page).toHaveURL(/\/deputado\//);
  });

  test('works from the keyboard alone', async ({ page }) => {
    const input = await search(page, 'silva');
    await expect(deputies(page).first()).toBeVisible({ timeout: 10_000 });

    const id = await deputies(page).first().getAttribute('id');
    for (let i = 0; i < 20 && (await input.getAttribute('aria-activedescendant')) !== id; i++) {
      await input.press('ArrowDown');
    }
    await expect(deputies(page).first()).toHaveAttribute('aria-selected', 'true');
    await input.press('Enter');
    await expect(page).toHaveURL(/\/deputado\//);
  });

  test('finds names typed without accents', async ({ page }) => {
    await search(page, 'jose');
    await expect(deputies(page).first()).toBeVisible({ timeout: 10_000 });
    await expect(deputies(page).filter({ hasText: 'José' }).first()).toBeVisible();
  });

  test('Escape clears the field, then closes it and gives the focus back', async ({ page }) => {
    const input = await search(page, 'x');
    await page.keyboard.press('Escape');
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('search-toggle')).toBeFocused();
  });
});
