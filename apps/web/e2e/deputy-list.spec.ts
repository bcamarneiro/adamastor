import { expect, test } from '@playwright/test';

// What the old pages printed: a position, points, a grade.
const SCORE_LANGUAGE = /#\d+|\bpt[s]\b|\bpontos\b|pontua\u00e7|ranking|\bnota\b/i;

/** Waits for the rows, not for the network: the Parliament photos can load for a long time. */
async function openList(page: import('@playwright/test').Page) {
  await page.goto('/lista');
  await expect(page.getByTestId('deputy-list-count')).toBeVisible();
}

test.describe('Deputy List Page', () => {
  test('should load the list page', async ({ page }) => {
    await page.goto('/lista');

    await expect(page).toHaveURL(/\/lista$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/lista de deputados/i);
  });

  test('/ranking should redirect to /lista', async ({ page }) => {
    await page.goto('/ranking');

    await expect(page).toHaveURL(/\/lista$/);
  });

  test('/ranking/completo should redirect to /lista', async ({ page }) => {
    await page.goto('/ranking/completo');

    await expect(page).toHaveURL(/\/lista$/);
  });

  test('should list deputies alphabetically by default', async ({ page }) => {
    await openList(page);

    await expect(page.locator('#sort-order')).toHaveValue('name');

    const names = await page.getByTestId('deputy-list-name').allTextContents();
    if (names.length === 0) {
      test.skip();
      return;
    }

    const sorted = [...names].sort((a, b) => a.localeCompare(b, 'pt'));
    expect(names).toEqual(sorted);
  });

  test('should show attendance and initiatives, with no grade, points or position', async ({
    page,
  }) => {
    await openList(page);

    const rows = page.getByTestId('deputy-list-row');
    if ((await rows.count()) === 0) {
      test.skip();
      return;
    }

    const firstRow = rows.first();
    await expect(firstRow.getByTestId('indicator-attendance')).toHaveText(
      /^(\d{1,3} %|sem dados)$/
    );
    await expect(firstRow.getByTestId('indicator-initiatives')).toHaveText(/^\d+$/);

    const listText = await page.getByTestId('deputy-list').innerText();
    expect(listText).not.toMatch(SCORE_LANGUAGE);
    await expect(page.getByText(/mais atividade registada|menos atividade registada/i)).toHaveCount(
      0
    );
  });

  test('should filter by party', async ({ page }) => {
    await openList(page);

    const partyFilter = page.locator('#party-filter');
    const options = partyFilter.locator('option');
    if ((await options.count()) < 2) {
      test.skip();
      return;
    }

    const acronym = (await options.nth(1).textContent()) ?? '';
    await partyFilter.selectOption({ index: 1 });

    const rows = page.getByTestId('deputy-list-row');
    await expect(rows.first()).toBeVisible();
    for (const text of await rows.allTextContents()) {
      expect(text).toContain(acronym);
    }
  });

  test('should filter by district', async ({ page }) => {
    await openList(page);

    const districtFilter = page.locator('#district-filter');
    const options = districtFilter.locator('option');
    if ((await options.count()) < 2) {
      test.skip();
      return;
    }

    const before = await page.getByTestId('deputy-list-count').innerText();
    await districtFilter.selectOption({ index: 1 });

    await expect(page.getByTestId('deputy-list-row').first()).toBeVisible();
    await expect(page.getByTestId('deputy-list-count')).not.toHaveText(before);
  });

  test('should sort by initiatives only when the reader asks for it', async ({ page }) => {
    await openList(page);

    if ((await page.getByTestId('deputy-list-row').count()) === 0) {
      test.skip();
      return;
    }

    await page.locator('#sort-order').selectOption('initiatives');

    const counts = (
      await page.getByTestId('deputy-list').getByTestId('indicator-initiatives').allTextContents()
    ).map((text) => Number.parseInt(text, 10));
    const descending = [...counts].sort((a, b) => b - a);
    expect(counts).toEqual(descending);
  });

  // No list should ever show more people than there are seats.
  test('should not list more than 230 deputies', async ({ page }) => {
    await openList(page);

    const countText = await page.getByTestId('deputy-list-count').innerText();
    const total = Number.parseInt(countText, 10);

    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(230);
  });

  test('should not show suspended deputies', async ({ page }) => {
    await openList(page);

    await expect(page.getByTestId('deputy-list').getByText(/suspenso|suspens/i)).toHaveCount(0);
  });

  // Legislature format should be roman numerals, no ordinal suffix
  test('legislature badge should display roman numeral without ordinal suffix', async ({
    page,
  }) => {
    await openList(page);

    // Match any roman-numeral legislature followed by "Legislatura"
    const legislatureBadge = page.getByText(/[IVXLCDM]+\s+Legislatura/i);

    // Fail if no legislature badge appears at all — silent-pass guard
    await expect(legislatureBadge.first()).toBeVisible();

    const badgeText = await legislatureBadge.first().textContent();
    expect(badgeText).not.toContain('ª');
  });

  test('should link to the methodology', async ({ page }) => {
    await page.goto('/lista');

    await page.getByRole('link', { name: /o que cada indicador mede/i }).click();
    await expect(page).toHaveURL(/\/metodologia$/);
  });
});
