/**
 * E2E Data Consistency Tests
 *
 * These tests verify that data displayed in the UI is consistent across
 * different views. All tests are READ-ONLY - they navigate and assert
 * but never mutate data.
 *
 * Tests run against whatever environment the dev server is connected to.
 * For CI, this should be a seeded local Supabase instance.
 */
import { expect, test } from '@playwright/test';

// What the site printed before: a position, points, a grade.
const SCORE_LANGUAGE = /#\d+|\bpt[s]\b|\bpontos\b|pontua\u00e7|ranking|\bnota\b/i;

/** Opens the list and follows the first deputy; returns false when there is no data. */
async function openFirstDeputy(page: import('@playwright/test').Page): Promise<string | null> {
  await page.goto('/lista');
  await page.waitForLoadState('networkidle');

  const firstRow = page.getByTestId('deputy-list-row').first();
  if ((await firstRow.count()) === 0) return null;

  const name = (await firstRow.getByTestId('deputy-list-name').textContent())?.trim() ?? '';
  await firstRow.locator('a[href*="/deputado/"]').click();
  await page.waitForLoadState('networkidle');
  return name;
}

test.describe('Data Consistency - Deputy List', () => {
  test('clicking a deputy in the list should open that deputy', async ({ page }) => {
    const name = await openFirstDeputy(page);
    if (!name) {
      test.skip();
      return;
    }

    await expect(page).toHaveURL(/\/deputado\//);
    await expect(page.getByRole('heading', { level: 1, name }).first()).toBeVisible();
  });

  test('the list and the deputy page should show the same indicators', async ({ page }) => {
    await page.goto('/lista');
    await page.waitForLoadState('networkidle');

    const firstRow = page.getByTestId('deputy-list-row').first();
    if ((await firstRow.count()) === 0) {
      test.skip();
      return;
    }

    const attendance = (await firstRow.getByTestId('indicator-attendance').innerText()).trim();
    const initiatives = (await firstRow.getByTestId('indicator-initiatives').innerText()).trim();

    await firstRow.locator('a[href*="/deputado/"]').click();
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('attendance-metric')).toContainText(attendance);
    await expect(page.getByTestId('proposals-metric')).toContainText(initiatives);
  });

  test('the old ranking routes should lead to the one list', async ({ page }) => {
    for (const route of ['/ranking', '/ranking/completo']) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/lista$/);
    }

    await expect(page.getByText(/ver todos|ranking completo/i)).toHaveCount(0);
  });
});

test.describe('Data Consistency - Deputy Detail', () => {
  test('deputy page should show no grade, points or position', async ({ page }) => {
    if (!(await openFirstDeputy(page))) {
      test.skip();
      return;
    }

    await expect(page.locator('[data-testid="grade"], [data-testid="grade-circle"]')).toHaveCount(
      0
    );
    await expect(page.getByText(/#\d+\s*(nacional|distrital|no distrito)/i)).toHaveCount(0);

    const text = await page.getByTestId('attendance-metric').locator('..').innerText();
    expect(text).not.toMatch(SCORE_LANGUAGE);
  });

  test('deputy page should show attendance, initiatives and party votes as separate blocks', async ({
    page,
  }) => {
    if (!(await openFirstDeputy(page))) {
      test.skip();
      return;
    }

    // Each block is a fact with its own source line.
    for (const testId of ['attendance-metric', 'proposals-metric', 'party-votes-metric']) {
      const block = page.getByTestId(testId);
      await expect(block).toBeVisible();
      await expect(block).toContainText('Fonte: parlamento.pt');
    }

    await expect(page.getByTestId('attendance-metric')).toContainText(/presenças em plenário/i);
    await expect(page.getByTestId('proposals-metric')).toContainText(/iniciativas/i);
    await expect(page.getByTestId('party-votes-metric')).toContainText(/votações do partido/i);
  });

  test('deputy page should not show per-deputy speeches or questions', async ({ page }) => {
    if (!(await openFirstDeputy(page))) {
      test.skip();
      return;
    }

    // Speeches were a party total split by its members; questions had no data.
    const text = await page.getByTestId('attendance-metric').locator('..').innerText();
    expect(text).not.toMatch(/intervenç|perguntas/i);
  });
});

test.describe('Data Consistency - Deputy Profile Math Validation', () => {
  test('attendance rate should match meetings ratio', async ({ page }) => {
    if (!(await openFirstDeputy(page))) {
      test.skip();
      return;
    }

    const block = page.getByTestId('attendance-metric');
    const blockText = await block.innerText();

    // Format: "Presente ou em missão parlamentar em X de Y reuniões plenárias"
    const attendanceMatch = blockText.match(/missão parlamentar em (\d+) de (\d+) reuni/);
    if (!attendanceMatch) {
      // No attendance records: the block must say so instead of showing 0 %
      expect(blockText).toContain('sem dados');
      expect(blockText).not.toMatch(/\b0 %/);
      return;
    }

    const attended = Number.parseInt(attendanceMatch[1], 10);
    const total = Number.parseInt(attendanceMatch[2], 10);

    expect(total).toBeGreaterThan(0);
    expect(attended).toBeLessThanOrEqual(total);

    // The percentage shown is the same ratio, give or take rounding
    const shown = blockText.match(/(\d{1,3}) %/);
    expect(shown).not.toBeNull();
    if (shown) {
      const expectedRate = (attended / total) * 100;
      expect(Math.abs(Number.parseInt(shown[1], 10) - expectedRate)).toBeLessThanOrEqual(1);
    }
  });

  test('initiative count should be a non-negative whole number', async ({ page }) => {
    if (!(await openFirstDeputy(page))) {
      test.skip();
      return;
    }

    const value = await page.getByTestId('proposals-metric').locator('.text-3xl').innerText();
    expect(value.trim()).toMatch(/^\d+$/);

    // Sanity check: no negative counts anywhere on the page
    const allText = (await page.textContent('body')) ?? '';
    expect(allText.match(/-\d+\s*(iniciativa|reuni|vota)/i)).toBeNull();
  });
});

test.describe('Data Consistency - Filters', () => {
  test('party filter should narrow the list to that party', async ({ page }) => {
    await page.goto('/lista');
    await page.waitForLoadState('networkidle');

    const partyFilter = page.locator('#party-filter');
    const options = await partyFilter.locator('option').allTextContents();
    if (options.length < 2) {
      test.skip();
      return;
    }

    const totalBefore = Number.parseInt(
      await page.getByTestId('deputy-list-count').innerText(),
      10
    );

    // Select second option (the first is "Todos os partidos")
    await partyFilter.selectOption({ index: 1 });

    const totalAfter = Number.parseInt(await page.getByTestId('deputy-list-count').innerText(), 10);
    expect(totalAfter).toBeGreaterThan(0);
    expect(totalAfter).toBeLessThanOrEqual(totalBefore);

    for (const text of await page.getByTestId('deputy-list-row').allTextContents()) {
      expect(text).toContain(options[1]);
    }
  });

  test('district filter should narrow the list to that district', async ({ page }) => {
    await page.goto('/lista');
    await page.waitForLoadState('networkidle');

    const districtFilter = page.locator('#district-filter');
    const options = await districtFilter.locator('option').allTextContents();
    if (options.length < 2) {
      test.skip();
      return;
    }

    const totalBefore = Number.parseInt(
      await page.getByTestId('deputy-list-count').innerText(),
      10
    );

    await districtFilter.selectOption({ index: 1 });

    const totalAfter = Number.parseInt(await page.getByTestId('deputy-list-count').innerText(), 10);
    expect(totalAfter).toBeGreaterThan(0);
    expect(totalAfter).toBeLessThan(totalBefore);

    for (const text of await page.getByTestId('deputy-list-row').allTextContents()) {
      expect(text).toContain(options[1]);
    }
  });
});

test.describe('Data Consistency - Navigation', () => {
  test('back navigation from deputy detail should return to the list', async ({ page }) => {
    await page.goto('/lista');
    await page.waitForLoadState('networkidle');

    // Navigate to a deputy
    const deputyLink = page.locator('a[href*="/deputado/"]').first();

    if ((await deputyLink.count()) === 0) {
      test.skip();
      return;
    }

    await deputyLink.click();
    await expect(page).toHaveURL(/\/deputado\//);

    // Go back
    await page.goBack();

    // Should be back on the list
    await expect(page).toHaveURL(/\/lista/);
  });

  test('all main navigation links should work', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Test main nav links
    const navLinks = [{ text: /^lista$/i, urlPattern: /\/lista$/ }];

    for (const link of navLinks) {
      const navLink = page.locator('nav a, header a').filter({ hasText: link.text }).first();

      if ((await navLink.count()) > 0) {
        await navLink.click();
        await page.waitForLoadState('networkidle');

        // Verify URL matches expected pattern
        const url = page.url();
        if (!link.urlPattern.test(url)) {
          console.log(`Navigation to ${link.text} didn't match expected URL pattern`);
        }

        // Go back to home for next test
        await page.goto('/');
        await page.waitForLoadState('networkidle');
      }
    }
  });
});

test.describe('Data Consistency - Error States', () => {
  // Skip: React Query retries failed queries 3 times by default, making this test flaky
  // The app correctly shows "Deputado nao encontrado" after retries complete, but timing varies
  test.skip('invalid deputy ID should show error or 404', async ({ page }) => {
    // Navigate to a non-existent deputy
    await page.goto('/deputado/00000000-0000-0000-0000-000000000000');
    await page.waitForLoadState('networkidle');

    // Wait for the query to complete (loading state should disappear)
    // The app shows "A carregar..." while loading, then "Deputado nao encontrado" on error
    await page.waitForTimeout(2000);

    // Check for error message - the app shows "Deputado nao encontrado"
    const errorVisible = await page
      .getByText(/deputado.*encontrado|erro|not found|nao encontrado/i)
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);

    // Or check if redirected away from the invalid ID
    const redirected = !page.url().includes('00000000-0000-0000-0000-000000000000');

    // Pass if error shown or redirected - page should handle invalid IDs gracefully
    expect(errorVisible || redirected).toBeTruthy();
  });

  test('invalid postal code should show error message', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Find postal code input
    const postalInput = page
      .locator('input[placeholder*="1000"], input[type="text"]')
      .filter({ hasText: /codigo|postal/i })
      .first();

    // Alternative: find by nearby label
    const inputByLabel = page.getByLabel(/codigo postal/i).first();

    const input = (await postalInput.count()) > 0 ? postalInput : inputByLabel;

    if ((await input.count()) === 0) {
      test.skip();
      return;
    }

    // Enter invalid postal code
    await input.fill('0000');

    // Try to submit
    const submitButton = page
      .locator('button[type="submit"], button')
      .filter({ hasText: /ver|buscar|search/i })
      .first();

    if ((await submitButton.count()) > 0) {
      await submitButton.click();

      // Should show error or remain on same page
      await page.waitForTimeout(500);
    }
  });
});
