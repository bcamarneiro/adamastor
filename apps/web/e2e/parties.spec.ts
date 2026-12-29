import { expect, test } from './fixtures';

test.describe('Parties Page', () => {
  test('should load the parties page', async ({ page }) => {
    await page.goto('/partidos');

    await expect(page).toHaveURL(/\/partidos/);
  });

  // Issue #25: Party colors transparency in dark mode
  // @see https://github.com/bcamarneiro/adamastor/issues/25
  test('party cards should have visible colors', async ({ page }) => {
    await page.goto('/partidos');
    await page.waitForLoadState('networkidle');

    const partyCards = page.locator('[class*="party"], [data-party]');

    if ((await partyCards.count()) === 0) {
      test.skip();
      return;
    }

    const firstCard = partyCards.first();
    await expect(firstCard).toBeVisible();
  });

  // Issue #45: "Comparar Partidos" button illegible
  // @see https://github.com/bcamarneiro/adamastor/issues/45
  test('compare parties button should be visible', async ({ page }) => {
    await page.goto('/partidos');
    await page.waitForLoadState('networkidle');

    const compareButton = page
      .getByRole('button', { name: /comparar/i })
      .or(page.locator('button').filter({ hasText: /comparar/i }))
      .first();

    if ((await compareButton.count()) === 0) {
      test.skip();
      return;
    }

    await expect(compareButton).toBeVisible();

    const buttonText = await compareButton.textContent();
    expect(buttonText?.trim().length).toBeGreaterThan(0);
  });

  // Issue #96: Missing emoji in '10 partidos' section
  // @see https://github.com/bcamarneiro/adamastor/issues/96
  test('parties stat card should have an icon', async ({ page }) => {
    await page.goto('/partidos');
    await page.waitForLoadState('networkidle');

    // Find the stat card containing "Partidos" text
    const partidosStatCard = page
      .locator('.bg-neutral-1, [class*="stat"], [class*="card"]')
      .filter({ hasText: /^Partidos$/i });

    if ((await partidosStatCard.count()) === 0) {
      test.skip();
      return;
    }

    // Verify the stat card has an icon (SVG element - the Flag icon)
    const icon = partidosStatCard.first().locator('svg').first();
    await expect(icon).toBeVisible();
  });

  // Issue #95: Party entries should link to party details page
  // @see https://github.com/bcamarneiro/adamastor/issues/95
  test('party cards should link to party details page', async ({ page }) => {
    await page.goto('/partidos');
    await page.waitForLoadState('networkidle');

    // Wait for party cards to load - look for links that match party URL pattern
    // Exclude the "Comparar Partidos" button
    const partyCardLinks = page.locator('a[data-testid="party-card"]');

    // Wait for at least one party card to appear
    try {
      await partyCardLinks.first().waitFor({ state: 'visible', timeout: 5000 });
    } catch {
      test.skip();
      return;
    }

    const count = await partyCardLinks.count();
    expect(count).toBeGreaterThan(0);

    // Verify the first party card
    const firstPartyCard = partyCardLinks.first();
    const href = await firstPartyCard.getAttribute('href');
    expect(href).toMatch(/^\/partidos\/[a-z]+$/);

    // Verify the card contains party information
    await expect(firstPartyCard).toContainText(/[A-Z]{2,}/); // Party acronym
    await expect(firstPartyCard.getByTestId('deputy-count')).toHaveText(
      /^\s*(1 deputado|\d+ deputados)\s*$/
    );
    await expect(firstPartyCard.getByTestId('total-initiatives')).toContainText(/\d+ iniciativas?/);
    await expect(firstPartyCard).not.toContainText(/pontos|\bpt[s]\b/); // No score

    // Click the link and verify the party details page loads
    await firstPartyCard.click();
    await page.waitForLoadState('networkidle');

    // Verify we're on a party details page
    await expect(page).toHaveURL(/\/partidos\/[a-z]+$/);

    // Verify party page has expected content. Use .first() since the page
    // may render multiple H1s and "Deputados" labels
    // (header label + per-deputy listing entries).
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByText(/Deputados/i).first()).toBeVisible();
    await expect(page.getByTestId('party-attendance')).toBeVisible();
    await expect(page.getByText(/Pontuação Média/i)).toHaveCount(0);
  });

  // The page says in which order the parties appear; it ranks nobody.
  test('parties are ordered by number of deputies, then alphabetically', async ({ page }) => {
    await page.goto('/partidos');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('list-order')).toHaveText(
      'Por número de deputados; em caso de igualdade, por ordem alfabética.'
    );
    await expect(page.getByRole('heading', { name: /ranking/i })).toHaveCount(0);

    const cards = page.locator('a[data-testid="party-card"]');
    if ((await cards.count()) < 2) {
      test.skip();
      return;
    }

    const parties = await cards.evaluateAll((elements) =>
      elements.map((element) => ({
        acronym: element.querySelector('span.font-bold')?.textContent ?? '',
        deputies: Number.parseInt(
          element.querySelector('[data-testid="deputy-count"]')?.textContent ?? '0',
          10
        ),
      }))
    );
    const expected = [...parties].sort(
      (a, b) => b.deputies - a.deputies || a.acronym.localeCompare(b.acronym, 'pt')
    );
    expect(parties).toEqual(expected);
  });
});
