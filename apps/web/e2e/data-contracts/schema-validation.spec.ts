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
    // Intercept API call and capture response
    // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
    let apiDeputies: any[] = [];
    await page.route('**/rest/v1/deputies*', async (route) => {
      const response = await route.fetch();
      apiDeputies = await response.json();
      await route.fulfill({ response });
    });

    // Navigate to the deputy list page
    await page.goto('/lista');
    await expect(page.getByTestId('deputy-list-count')).toBeVisible();

    // Skip if no data available
    if (!apiDeputies || apiDeputies.length === 0) {
      test.skip();
      return;
    }

    // Validate API response schema using our validators
    expect(apiDeputies.length, 'Should have deputies in response').toBeGreaterThan(0);

    // Validate array of deputies (samples first 3)
    validateArray(apiDeputies, DeputySchema, 1);

    // Validate individual deputy fields
    const firstDeputy = apiDeputies[0];
    expect(firstDeputy.id, 'Deputy should have id').toBeTruthy();
    expect(firstDeputy.name, 'Deputy should have name').toBeTruthy();
    expect(typeof firstDeputy.is_active, 'Deputy should have is_active boolean').toBe('boolean');

    // If stats are present, validate them
    if (firstDeputy.proposal_count !== undefined) {
      DeputySchema.validateWithStats(firstDeputy);
    }
  });
});
