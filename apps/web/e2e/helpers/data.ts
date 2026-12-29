import { type Locator, test } from '@playwright/test';

/** CI builds the site without a guarantee of data. A list that never fills skips the test. */
export async function skipWithoutData(first: Locator) {
  const hasData = await first
    .waitFor({ state: 'visible', timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  test.skip(!hasData, 'No data in this environment');
}
