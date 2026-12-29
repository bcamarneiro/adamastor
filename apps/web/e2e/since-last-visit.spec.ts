import { expect, type Page, test } from '@playwright/test';

/** As if this browser had been here ninety days ago. */
async function cameBefore(page: Page, topics: string[] = []) {
  await page.addInitScript((followed) => {
    if (localStorage.getItem('dolho:visita')) return;
    const seenAt = new Date(Date.now() - 90 * 86_400_000).toISOString();
    localStorage.setItem('dolho:visita', JSON.stringify({ since: null, seenAt }));
    localStorage.setItem(
      'dolho:temas',
      JSON.stringify({ state: { topics: followed }, version: 1 })
    );
  }, topics);
}

const section = (page: Page) =>
  page.locator('section').filter({ hasText: 'Desde a tua última visita' });

test.describe('Since the last visit', () => {
  test('a first visit shows nothing about it', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Círculos eleitorais' })).toBeVisible();
    await expect(section(page)).toHaveCount(0);
  });

  test('a returning reader opens exactly the new votes', async ({ page }) => {
    await cameBefore(page);
    await page.goto('/');
    const all = section(page).getByRole('link', { name: /^Ver (as|a) / });
    await expect(all).toBeVisible({ timeout: 10_000 });
    await expect(section(page).getByRole('heading', { level: 3 }).first()).toBeVisible();

    await all.click();
    await expect(page).toHaveURL(/\/votacoes\?desde=/);
    await expect(page.getByText(/chegaram ao site depois de/)).toBeVisible();
    await page.getByRole('button', { name: 'Mostrar todas' }).click();
    await expect(page).toHaveURL(/\/votacoes$/);
  });

  test('a topic is followed in the votes page and counted in the front page', async ({ page }) => {
    await cameBefore(page);
    await page.goto('/votacoes?q=saude');
    await page.getByRole('button', { name: 'Seguir «saude»' }).click();
    await expect(page.getByRole('button', { name: 'Deixar de seguir «saude»' })).toBeFocused();

    await page.goto('/');
    await expect(section(page).getByRole('link', { name: /^Ver (as|a) / })).toBeVisible({
      timeout: 10_000,
    });
    const topic = section(page).getByRole('link', { name: /^saude/ });
    await expect(topic).toContainText(/\d+ votaç/, { timeout: 10_000 });

    const label = await topic.innerText();
    const count = Number(label.match(/(\d+) votaç/)?.[1] ?? 0);
    expect(count).toBeGreaterThan(0);

    await topic.click();
    // Both pages find the same votes (first page shows up to 30 results).
    await expect(page.locator('main article')).toHaveCount(Math.min(count, 30));
  });

  test('the topics never leave the browser from the front page', async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (request) => urls.push(`${request.url()} ${request.postData() ?? ''}`));
    await cameBefore(page, ['zebra-de-teste']);
    await page.goto('/');
    await expect(page.getByRole('link', { name: /zebra-de-teste/ })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(urls.filter((url) => url.includes('zebra'))).toEqual([]);
  });
});
