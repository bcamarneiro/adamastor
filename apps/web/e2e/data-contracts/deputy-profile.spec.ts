import { expect, test } from '@playwright/test';

test('deputy profile renders API data correctly', async ({ page }) => {
  let apiDeputy: unknown;

  // Intercept Supabase REST API for deputy details
  await page.route(/\/rest\/v1\/deputy_details\?.*id=eq\./, async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    apiDeputy = Array.isArray(data) ? data[0] : data;
    await route.fulfill({ response });
  });

  // Navigate to first deputy profile
  await page.goto('/lista');
  await page.waitForLoadState('networkidle');

  // Check if the list has deputies
  const deputyLinks = page.locator('[data-testid="deputy-list-row"] a');
  if ((await deputyLinks.count()) === 0) {
    test.skip();
    return;
  }

  // Click the first deputy to go to the profile
  await deputyLinks.first().click();
  await page.waitForLoadState('networkidle');

  // Skip if no data
  if (!apiDeputy) {
    test.skip();
    return;
  }

  // Validate basic information
  // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
  const deputy = apiDeputy as any;
  await expect(page.locator('h1')).toContainText(deputy.short_name);
  await expect(page.locator('[data-testid="party-badge"]')).toContainText(deputy.party_acronym);

  // Validate photo if present
  if (deputy.photo_url) {
    const img = page.locator('[data-testid="deputy-photo"]');
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute('src', new RegExp(deputy.photo_url));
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

test('deputy profile voting history matches API', async ({ page }) => {
  let apiVotingHistory: unknown;

  // Intercept voting history API
  await page.route('**/rest/v1/voting_records*', async (route) => {
    const response = await route.fetch();
    apiVotingHistory = await response.json();
    await route.fulfill({ response });
  });

  await page.goto('/lista');
  await page.waitForLoadState('networkidle');

  // Check if the list has deputies
  const deputyLinks = page.locator('[data-testid="deputy-list-row"] a');
  if ((await deputyLinks.count()) === 0) {
    test.skip();
    return;
  }

  await deputyLinks.first().click();
  await page.waitForLoadState('networkidle');

  // Skip if no voting data
  if (!apiVotingHistory || (Array.isArray(apiVotingHistory) && apiVotingHistory.length === 0)) {
    test.skip();
    return;
  }

  // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
  const votingRecords = apiVotingHistory as any[];

  // Validate first 3 voting records
  for (let i = 0; i < Math.min(3, votingRecords.length); i++) {
    const vote = votingRecords[i];
    const voteElement = page.locator('[data-testid="vote-record"]').nth(i);

    await expect(voteElement).toContainText(vote.initiative_title);
    await expect(voteElement).toContainText(vote.vote_value); // "Sim", "Não", "Abstenção"
  }
});
