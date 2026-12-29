import { expect, test } from '@playwright/test';

const TINY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';

test('deputy profile renders API data correctly', async ({ page }) => {
  // Prevent synthetic E2E photo URLs from hitting parlamento.pt and falling back to placeholder
  await page.route('**/webutils/getimage.aspx?id=999*', (route) =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: TINY_SVG })
  );

  // Navigate to the list and wait for the first deputy link
  await page.goto('/lista');
  const firstLink = page.locator('[data-testid="deputy-list-row"] a').first();
  await expect(firstLink).toBeVisible({ timeout: 10_000 });

  // Click the first deputy and capture the deputy_details API response
  const [detailResponse] = await Promise.all([
    page.waitForResponse(
      (res) =>
        /\/rest\/v1\/deputy_details\?.*id=eq\./.test(res.url()) && res.request().method() === 'GET'
    ),
    firstLink.click(),
  ]);

  const rawData = await detailResponse.json();
  // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
  const deputy = (Array.isArray(rawData) ? rawData[0] : rawData) as any;
  expect(deputy, 'deputy_details API returned a deputy').toBeTruthy();

  // Validate basic information
  await expect(page.locator('h1')).toContainText(deputy.short_name);
  await expect(page.locator('[data-testid="party-badge"]')).toContainText(deputy.party_acronym);

  // Validate photo if present
  if (deputy.photo_url) {
    const img = page.locator('[data-testid="deputy-photo"]');
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute('src', deputy.photo_url);
  }

  // Attendance: present of total, or «sem dados» when there are no records
  const attendance = page.locator('[data-testid="attendance-metric"]');
  if ((deputy.meetings_total ?? 0) > 0) {
    await expect(attendance).toContainText(String(deputy.meetings_attended));
    await expect(attendance).toContainText(String(deputy.meetings_total));
  } else {
    await expect(attendance).toContainText('sem dados');
  }
  await expect(attendance).toContainText('Fonte: parlamento.pt');

  // Initiatives
  const proposals = page.locator('[data-testid="proposals-metric"]');
  await expect(proposals).toContainText(String(deputy.proposal_count));
  await expect(proposals).toContainText('Fonte: parlamento.pt');

  // Party votes are a separate block
  await expect(page.locator('[data-testid="party-votes-metric"]')).toBeVisible();

  // No grade, points or position anywhere on the page
  await expect(page.locator('[data-testid="national-rank"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="grade-circle"]')).toHaveCount(0);
  const bodyText = await page.locator('main, body').first().innerText();
  expect(bodyText).not.toMatch(/#\d+ (nacional|distrital)|\bpt[s]\b|\bpontos\b/i);
});
