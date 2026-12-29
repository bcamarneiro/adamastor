import { expect, test } from '@playwright/test';

test('deputy list renders deputies from API correctly', async ({ page }) => {
  // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
  let apiDeputies: any[] = [];
  let requestedColumns = '';

  // Intercept the Supabase REST call behind the list
  await page.route('**/rest/v1/deputy_details*', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (Array.isArray(body) && body.length > apiDeputies.length) {
      apiDeputies = body;
      requestedColumns = new URL(route.request().url()).searchParams.get('select') ?? '';
    }
    await route.fulfill({ response });
  });

  await page.goto('/lista');
  await page.waitForLoadState('networkidle');

  // Skip if no data
  if (!apiDeputies || apiDeputies.length === 0) {
    test.skip();
    return;
  }

  // The list asks only for what it shows: no score, grade or position.
  expect(requestedColumns).toContain('attendance_rate');
  expect(requestedColumns).toContain('proposal_count');
  expect(requestedColumns).not.toMatch(/score|grade|rank/);

  // Validate basic schema
  const firstDeputy = apiDeputies[0];
  expect(typeof firstDeputy.short_name).toBe('string');
  expect(typeof firstDeputy.proposal_count).toBe('number');
  expect(firstDeputy).toHaveProperty('attendance_rate');
  expect(firstDeputy).toHaveProperty('meetings_total');
  expect(firstDeputy).toHaveProperty('party_acronym');

  // Validate rendered matches API (first 5 deputies, alphabetical like the page)
  const expected = [...apiDeputies].sort((a, b) => a.short_name.localeCompare(b.short_name, 'pt'));
  const rows = page.getByTestId('deputy-list-row');

  for (let i = 0; i < Math.min(5, expected.length); i++) {
    const deputy = expected[i];
    const row = rows.nth(i);

    await expect(row.getByTestId('deputy-list-name')).toHaveText(deputy.short_name);
    await expect(row.getByTestId('indicator-initiatives')).toHaveText(
      String(deputy.proposal_count)
    );

    const hasRecords = (deputy.meetings_total ?? 0) > 0 && deputy.attendance_rate !== null;
    await expect(row.getByTestId('indicator-attendance')).toHaveText(
      hasRecords ? `${Math.round(deputy.attendance_rate)} %` : 'sem dados'
    );

    if (deputy.party_acronym) {
      await expect(row).toContainText(deputy.party_acronym);
    }
  }
});
