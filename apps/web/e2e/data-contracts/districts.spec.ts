import { expect, test } from '@playwright/test';

async function loadDistrictStats(page: import('@playwright/test').Page, url: string) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes('/rest/v1/district_stats') && res.request().method() === 'GET'
    ),
    page.goto(url),
  ]);
  // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
  return (await response.json()) as any[];
}

test('districts page renders API data correctly', async ({ page }) => {
  const apiDistricts = await loadDistrictStats(page, '/distritos');
  expect(apiDistricts.length).toBeGreaterThan(0);

  // Validate basic schema
  const firstDistrict = apiDistricts[0];
  expect(firstDistrict).toHaveProperty('name');
  expect(typeof firstDistrict.name).toBe('string');

  await expect(page.locator('[data-testid="district-card"]').first()).toBeVisible({
    timeout: 10_000,
  });

  // The page sorts districts alphabetically with Portuguese collation
  const expected = [...apiDistricts].sort((a, b) => a.name.localeCompare(b.name, 'pt'));

  // Validate rendered matches API (first 5 districts)
  for (let i = 0; i < Math.min(5, expected.length); i++) {
    const district = expected[i];
    const card = page.locator('[data-testid="district-card"]').nth(i);

    await expect(card).toContainText(district.name);

    if (district.active_deputies !== undefined) {
      await expect(card.locator('[data-testid="deputy-count"]')).toContainText(
        String(district.active_deputies)
      );
    }
  }
});

test('districts page aggregated metrics match API', async ({ page }) => {
  const apiDistricts = await loadDistrictStats(page, '/distritos');
  expect(apiDistricts.length).toBeGreaterThan(0);

  const expected = [...apiDistricts].sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  const firstDistrict = expected[0];
  const firstCard = page.locator('[data-testid="district-card"]').first();
  await expect(firstCard).toBeVisible({ timeout: 10_000 });

  // The card shows deputies and signatures, never an average score
  await expect(firstCard.locator('[data-testid="deputy-count"]')).toContainText(
    String(firstDistrict.active_deputies)
  );
  await expect(firstCard.locator('[data-testid="total-signatures"]')).toContainText(
    /\d+ assinaturas?/
  );
  await expect(firstCard.locator('[data-testid="avg-grade"]')).toHaveCount(0);
});

test('districts comparison chart matches API', async ({ page }) => {
  const apiDistricts = await loadDistrictStats(page, '/distritos/comparar?a=lisboa&b=porto');
  expect(apiDistricts.length).toBeGreaterThan(0);

  const chart = page.locator('[data-testid="district-comparison-chart"]');
  await expect(chart).toBeVisible({ timeout: 10_000 });

  const chartItems = chart.locator('[data-testid="chart-item"]');
  await expect(chartItems).toHaveCount(3);

  const lisboa = apiDistricts.find((d) => d.name === 'Lisboa');
  const porto = apiDistricts.find((d) => d.name === 'Porto');
  expect(lisboa, 'Lisboa in district_stats API').toBeTruthy();
  expect(porto, 'Porto in district_stats API').toBeTruthy();

  const deputiesItem = chartItems.filter({ hasText: 'Deputados ativos' });
  await expect(deputiesItem).toContainText('Lisboa');
  await expect(deputiesItem).toContainText(String(lisboa.active_deputies));
  await expect(deputiesItem).toContainText('Porto');
  await expect(deputiesItem).toContainText(String(porto.active_deputies));
});
