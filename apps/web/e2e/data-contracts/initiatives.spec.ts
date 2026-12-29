import { expect, test } from '@playwright/test';
import { InitiativeSchema } from '../helpers/schemas';

// Issue #171: Initiatives Page Data Contract Tests
// @see https://github.com/bcamarneiro/debaixo-dolho/issues/171

test('initiatives page renders API data correctly', async ({ page }) => {
  let apiInitiatives: unknown;

  // Intercept initiatives JSON file endpoint (Vercel Blob Storage)
  await page.route('**/latest/iniciativas.json', async (route) => {
    const response = await route.fetch();
    apiInitiatives = await response.json();
    await route.fulfill({ response });
  });

  await page.goto('/initiatives');
  await page.waitForLoadState('networkidle', { timeout: 10000 });

  // Skip if no data
  if (!apiInitiatives || !Array.isArray(apiInitiatives) || apiInitiatives.length === 0) {
    test.skip();
    return;
  }

  // Validate schema for first initiative
  InitiativeSchema.validate(apiInitiatives[0]);

  // biome-ignore lint/suspicious/noExplicitAny: API response type is unknown in E2E tests
  const initiatives = apiInitiatives as any[];

  // The newest phase comes first, so the rows are matched by their title and not by position
  const rows = page.getByRole('list', { name: 'Iniciativas' }).getByRole('listitem');
  await expect(rows.first()).toBeVisible();

  for (const row of (await rows.all()).slice(0, 5)) {
    const title = (await row.getByRole('heading', { level: 2 }).innerText()).trim();
    const sameTitle = initiatives.filter((i) => i.IniTitulo.trim() === title);
    expect(sameTitle.length).toBeGreaterThan(0);

    const text = await row.innerText();
    const match = sameTitle.find((i) => text.includes(`n.º ${i.IniNr}`));
    expect(match, `number shown for "${title}"`).toBeTruthy();

    const latest = match.IniEventos.at(-1);
    if (latest?.Fase) await expect(row).toContainText(latest.Fase.trim());
  }
});

test('initiatives page voting results match API', async ({ page }) => {
  let apiInitiatives: unknown;

  // Intercept initiatives JSON file endpoint (Vercel Blob Storage)
  await page.route('**/latest/iniciativas.json', async (route) => {
    const response = await route.fetch();
    apiInitiatives = await response.json();
    await route.fulfill({ response });
  });

  await page.goto('/initiatives');
  await page.waitForLoadState('networkidle', { timeout: 10000 });

  // Skip if no data
  if (!apiInitiatives || !Array.isArray(apiInitiatives) || apiInitiatives.length === 0) {
    test.skip();
    return;
  }

  // Type definitions for unknown API response
  type InitiativeEvent = { Fase?: string; [key: string]: unknown };
  type Initiative = { IniEventos?: InitiativeEvent[]; IniNr?: string; [key: string]: unknown };

  const initiatives = apiInitiatives as Initiative[];

  const initiativeWithVotes = initiatives.find((i) =>
    i.IniEventos?.some((event) => event.Fase?.toLowerCase().includes('votação'))
  );
  if (!initiativeWithVotes) {
    test.skip();
    return;
  }

  // The list only renders what is on screen, so the filter brings the initiative into view
  await page.getByLabel('Palavras do título').fill(initiativeWithVotes.IniTitulo as string);
  const row = page
    .getByRole('list', { name: 'Iniciativas' })
    .getByRole('listitem')
    .filter({ hasText: `n.º ${initiativeWithVotes.IniNr}` })
    .first();
  await row.getByRole('heading', { level: 2 }).getByRole('button').click();

  for (const event of initiativeWithVotes.IniEventos ?? []) {
    if (event.Fase?.toLowerCase().includes('votação')) {
      await expect(row).toContainText(event.Fase.trim());
    }
  }
});
