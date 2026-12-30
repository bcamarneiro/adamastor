import { expect, test } from '@playwright/test';
import { InitiativeSchema } from '../helpers/schemas';

// Issue #171: Initiatives Page Data Contract Tests
// @see https://github.com/bcamarneiro/debaixo-dolho/issues/171

interface ApiPartyVote {
  id: string;
  voted_at: string;
  result: 'approved' | 'rejected';
  is_unanimous: boolean;
  parties_favor?: string[] | null;
  parties_against?: string[] | null;
  parties_abstain?: string[] | null;
}

interface ApiInitiative {
  id: string;
  external_id: string;
  title: string;
  number: string | null;
  type: string | null;
  type_desc: string | null;
  status: string | null;
  submitted_at: string | null;
  legislature: number;
  party_votes?: ApiPartyVote[] | null;
}

test('initiatives page renders Supabase data correctly', async ({ page }) => {
  let apiInitiatives: ApiInitiative[] = [];

  await page.route('**/rest/v1/initiatives*', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    if (Array.isArray(json) && json.length > 0 && 'title' in json[0]) {
      apiInitiatives = json as ApiInitiative[];
    }
    await route.fulfill({ response });
  });

  await page.goto('/initiatives');
  await page.waitForLoadState('networkidle', { timeout: 10000 });

  if (apiInitiatives.length === 0) {
    test.skip();
    return;
  }

  InitiativeSchema.validate(apiInitiatives[0]);

  const rows = page.getByRole('list', { name: 'Iniciativas' }).getByRole('listitem');
  await expect(rows.first()).toBeVisible();

  for (const row of (await rows.all()).slice(0, 5)) {
    const title = (await row.getByRole('heading', { level: 2 }).innerText()).trim();
    const match = apiInitiatives.find((i) => i.title.trim() === title);
    expect(match, `matched initiative "${title}"`).toBeTruthy();

    if (match?.number) {
      await expect(row).toContainText(`n.º ${match.number}`);
    }
    if (match?.status) {
      await expect(row).toContainText(match.status.trim());
    }
  }
});

test('initiatives page voting results match Supabase party_votes', async ({ page }) => {
  let apiInitiatives: ApiInitiative[] = [];

  await page.route('**/rest/v1/initiatives*', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    if (Array.isArray(json) && json.length > 0 && 'title' in json[0]) {
      apiInitiatives = json as ApiInitiative[];
    }
    await route.fulfill({ response });
  });

  await page.goto('/initiatives?votacao=com');
  await page.waitForLoadState('networkidle', { timeout: 10000 });

  const withVotes = apiInitiatives.find((i) => (i.party_votes?.length ?? 0) > 0);
  if (!withVotes) {
    test.skip();
    return;
  }

  const row = page
    .getByRole('list', { name: 'Iniciativas' })
    .getByRole('listitem')
    .filter({ hasText: withVotes.title })
    .first();

  // The list no longer opens a row: the votes are on the page of the initiative.
  await row.getByRole('heading', { level: 2 }).getByRole('link').click();
  await expect(
    page.getByRole('heading', { level: 2, name: 'O percurso desta proposta' })
  ).toBeVisible();

  const firstVote = withVotes.party_votes?.[0];
  if (firstVote) {
    const expectedOutcome = firstVote.result === 'approved' ? 'Aprovado' : 'Rejeitado';
    await expect(page.getByRole('main')).toContainText(expectedOutcome);
  }
});
