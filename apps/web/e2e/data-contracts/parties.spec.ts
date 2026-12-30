import { expect, test } from '@playwright/test';

/** The same words the party card prints. */
function deputyCountText(count: number): string {
  return count === 1 ? '1 deputado' : `${count} deputados`;
}

test('parties page renders API data correctly', async ({ page }) => {
  // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
  let apiParties: any[] = [];

  // Intercept Supabase REST API for parties
  await page.route('**/rest/v1/party_stats*', async (route) => {
    const response = await route.fetch();
    apiParties = await response.json();
    await route.fulfill({ response });
  });

  await page.goto('/partidos');
  await page.waitForLoadState('networkidle');

  // Skip if no data
  if (!apiParties || apiParties.length === 0) {
    test.skip();
    return;
  }

  // Validate basic schema
  const firstParty = apiParties[0];
  expect(firstParty).toHaveProperty('acronym');
  expect(firstParty).toHaveProperty('name');
  expect(typeof firstParty.acronym).toBe('string');
  expect(typeof firstParty.name).toBe('string');

  // The page orders parties by number of deputies, then alphabetically
  const expectedOrder = [...apiParties].sort(
    (a, b) => b.deputy_count - a.deputy_count || a.acronym.localeCompare(b.acronym, 'pt')
  );
  const cards = page.locator('a[data-testid="party-card"]');

  // Validate rendered matches API (first 5 parties)
  for (let i = 0; i < Math.min(5, expectedOrder.length); i++) {
    const party = expectedOrder[i];
    const card = cards.nth(i);

    // Validate party acronym and name
    await expect(card.getByText(party.acronym, { exact: true })).toBeVisible();
    await expect(card.getByText(party.name, { exact: true })).toBeVisible();

    // Validate deputy count if present
    if (party.deputy_count !== undefined) {
      await expect(card.getByTestId('deputy-count')).toHaveText(
        deputyCountText(party.deputy_count)
      );
    }

    // Validate party color indicator if present
    if (party.color) {
      const colorIndicator = card.getByTestId('party-swatch');
      const bgColor = await colorIndicator.evaluate(
        (el) => window.getComputedStyle(el).backgroundColor
      );
      // Just verify it has a background color set
      expect(bgColor).toBeTruthy();
      expect(bgColor).not.toBe('rgba(0, 0, 0, 0)');
    }
  }
});

test('parties page aggregated metrics match API', async ({ page }) => {
  // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
  let apiParties: any[] = [];
  // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
  let apiDeputies: any[] = [];

  await page.route('**/rest/v1/deputy_details*', async (route) => {
    const response = await route.fetch();
    apiDeputies = await response.json();
    await route.fulfill({ response });
  });

  // Intercept parties API with aggregated metrics
  await page.route('**/rest/v1/party_stats*', async (route) => {
    const response = await route.fetch();
    apiParties = await response.json();
    await route.fulfill({ response });
  });

  await page.goto('/partidos');
  await page.waitForLoadState('networkidle');

  // Skip if no data
  if (!apiParties || apiParties.length === 0) {
    test.skip();
    return;
  }

  // The view no longer needs to be asked for a score
  expect(apiParties[0]).not.toHaveProperty('avg_work_score');

  // Validate one party's aggregated indicators
  const party = apiParties[0];
  const card = page.locator('a[data-testid="party-card"]', {
    has: page.getByText(party.acronym, { exact: true }),
  });

  await expect(card.getByTestId('deputy-count')).toHaveText(deputyCountText(party.deputy_count));

  // Initiatives (total)
  await expect(card.getByTestId('total-signatures')).toContainText(
    String(party.total_proposals ?? 0)
  );

  // Average attendance is computed by the site, without the deputies who have no records
  const withRecords = apiDeputies.filter((d) => d.party_id === party.id && d.meetings_total > 0);
  if (withRecords.length > 0) {
    const average = withRecords.reduce((sum, d) => sum + d.attendance_rate, 0) / withRecords.length;
    await expect(card.getByTestId('avg-attendance')).toContainText(`${average.toFixed(0)} %`);
  } else {
    await expect(card.getByTestId('avg-attendance')).toHaveCount(0);
  }

  // No score, speeches or questions on the card
  await expect(card).not.toContainText(/pontos|\bpt[s]\b|intervenções|perguntas/i);
});

test('parties page summary stats match API', async ({ page }) => {
  // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
  let apiParties: any[] = [];

  // Intercept parties API
  await page.route('**/rest/v1/party_stats*', async (route) => {
    const response = await route.fetch();
    apiParties = await response.json();
    await route.fulfill({ response });
  });

  await page.goto('/partidos');
  await page.waitForLoadState('networkidle');

  // Skip if no data
  if (!apiParties || apiParties.length === 0) {
    test.skip();
    return;
  }

  // Calculate expected totals from API
  const expectedPartyCount = apiParties.length;
  const expectedTotalDeputies = apiParties.reduce((sum, p) => sum + (p.deputy_count || 0), 0);

  // Both totals sit beside the title of the list
  await expect(
    page.getByText(`${expectedPartyCount} partidos, ${expectedTotalDeputies} deputados`)
  ).toBeVisible();

  // There is no «Média Global» tile any more
  await expect(page.getByText('Média Global')).toHaveCount(0);
});
