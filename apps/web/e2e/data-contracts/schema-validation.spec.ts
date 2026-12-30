/**
 * Schema Validation Test
 *
 * This test verifies that our schema validators work correctly
 * with real API data from the deputy list page.
 */

import { expect, test } from '@playwright/test';
import { DeputySchema, validateArray } from '../helpers/schemas';

test.describe('Schema Validators', () => {
  test('should validate deputy data from the list API', async ({ page }) => {
    // Navigate to the deputy list page and capture the deputy_details API call
    const [response] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/rest/v1/deputy_details') &&
          res.url().includes('is_active=eq.true') &&
          res.request().method() === 'GET'
      ),
      page.goto('/lista'),
    ]);

    await expect(page.getByTestId('deputy-list-count')).toBeVisible({ timeout: 10_000 });

    // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
    const apiDeputies = (await response.json()) as any[];
    expect(apiDeputies.length, 'Should have deputies in response').toBeGreaterThan(0);

    // Validate array of deputies (samples first 3)
    validateArray(apiDeputies, DeputySchema, 1);

    // Validate individual deputy fields and stats
    const firstDeputy = apiDeputies[0];
    expect(firstDeputy.id, 'Deputy should have id').toBeTruthy();
    expect(firstDeputy.name, 'Deputy should have name').toBeTruthy();
    expect(firstDeputy.short_name, 'Deputy should have short_name').toBeTruthy();
    DeputySchema.validateWithStats(firstDeputy);

    // The list must never request scores, grades or rankings
    expect(firstDeputy).not.toHaveProperty('work_score');
    expect(firstDeputy).not.toHaveProperty('grade');
    expect(firstDeputy).not.toHaveProperty('national_rank');
    expect(firstDeputy).not.toHaveProperty('district_rank');
  });
});
