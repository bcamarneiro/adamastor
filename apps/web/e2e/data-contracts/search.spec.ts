import { expect, test } from '@playwright/test';
import { skipWithoutData } from '../helpers/data';

// Issue #171: Search Functionality Data Contract Tests
// @see https://github.com/bcamarneiro/debaixo-dolho/issues/171

interface Deputy {
  short_name: string;
  name: string;
  party_acronym: string | null;
  district_name: string | null;
}

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

test('deputies found are the ones in the API response, alphabetical and never by score', async ({
  page,
}) => {
  const requests: string[] = [];
  const bodies: Promise<unknown>[] = [];
  page.on('response', (response) => {
    const url = response.url();
    if (!url.includes('/rest/v1/deputy_details') || response.request().method() !== 'GET') return;
    requests.push(decodeURIComponent(url));
    bodies.push(response.json().catch(() => []));
  });

  await page.goto('/');
  await page.getByTestId('search-toggle').click();
  await page.getByTestId('global-search-input').first().fill('silva');

  const group = page.getByRole('group', { name: 'Deputados', exact: true });
  const options = group.getByRole('option');
  await skipWithoutData(options.first());

  const deputies = (await Promise.all(bodies)).filter(Array.isArray).flat() as Deputy[];
  const expected = deputies.filter((d) => fold(`${d.short_name} ${d.name}`).includes('silva'));
  const names = (await options.allInnerTexts())
    .map((text) => text.split('\n')[0].trim())
    .filter((name) => !name.startsWith('Ver os '));

  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt')));
  for (const [position, name] of names.entries()) {
    const deputy = expected.find((d) => d.short_name === name);
    expect(deputy, `${name} is in the API response`).toBeTruthy();
    if (deputy?.party_acronym) {
      await expect(options.nth(position)).toContainText(deputy.party_acronym);
    }
    if (deputy?.district_name) {
      await expect(options.nth(position)).toContainText(deputy.district_name);
    }
  }

  expect(requests.some((url) => url.includes('is_active=eq.true'))).toBe(true);
  for (const url of requests) expect(url).not.toMatch(/order=[^&]*(score|grade|rank)/);
});
