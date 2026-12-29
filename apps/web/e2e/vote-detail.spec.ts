import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

interface MockVoteRow {
  external_id: string;
  initiative_id: string;
  session_number: number | null;
  voted_at: string;
  result: 'approved' | 'rejected';
  is_unanimous: boolean;
  parties_favor: string[];
  parties_against: string[];
  parties_abstain: string[];
  initiatives: {
    external_id: string;
    number: string | null;
    type: string | null;
    title: string | null;
  };
}

const VOTES: MockVoteRow[] = [
  {
    external_id: 'V-1001',
    initiative_id: '00000000-0000-0000-0000-000000001001',
    session_number: 14,
    voted_at: '2026-03-15',
    result: 'approved',
    is_unanimous: false,
    parties_favor: ['PS', 'PSD', 'IL'],
    parties_against: ['CH', 'BE'],
    parties_abstain: ['PCP', 'L'],
    initiatives: {
      external_id: 'INI-1001',
      number: '12/XVII',
      type: 'Projeto de Lei',
      title: 'Medidas de apoio ao transporte público',
    },
  },
  {
    external_id: 'V-1002',
    initiative_id: '00000000-0000-0000-0000-000000001002',
    session_number: 12,
    voted_at: '2026-03-10',
    result: 'rejected',
    is_unanimous: false,
    parties_favor: ['BE', 'PCP'],
    parties_against: ['PS', 'PSD', 'CH', 'IL'],
    parties_abstain: ['L'],
    initiatives: {
      external_id: 'INI-1002',
      number: '34/XVII',
      type: 'Projeto de Resolução',
      title: 'Recomendação sobre a rede escolar pública',
    },
  },
];

const PARTIES = ['BE', 'CH', 'IL', 'L', 'PCP', 'PS', 'PSD'].map((acronym) => ({ acronym }));

async function mockVoteApi(page: Page) {
  await page.route('**/rest/v1/party_votes*', async (route) => {
    const url = new URL(route.request().url());
    const externalIdParam = url.searchParams.get('external_id');

    if (externalIdParam?.startsWith('eq.')) {
      const requestedId = externalIdParam.slice(3);
      const match = VOTES.filter((vote) => vote.external_id === requestedId);
      await route.fulfill({ status: 200, contentType: 'application/json', json: match });
      return;
    }

    await route.fulfill({ status: 200, contentType: 'application/json', json: VOTES });
  });

  await page.route('**/rest/v1/parties*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', json: PARTIES });
  });

  await page.route('**/rest/v1/sync_state*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: [{ last_synced_at: new Date().toISOString() }],
    });
  });
}

test.describe('Vote detail page', () => {
  test('opens a vote from the votes list', async ({ page }) => {
    await mockVoteApi(page);
    await page.goto('/votacoes');

    const voteLink = page.getByRole('link', {
      name: 'Medidas de apoio ao transporte público',
      exact: true,
    });
    await expect(voteLink).toBeVisible();
    await voteLink.click();

    await expect(page).toHaveURL(/\/votacoes\/V-1001$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Medidas de apoio ao transporte público' })
    ).toBeVisible();
    await expect(page.getByText('Projeto de Lei')).toBeVisible();
    await expect(page.getByText('12/XVII')).toBeVisible();
    await expect(page.getByText('15/03/2026')).toBeVisible();
    await expect(page.getByText('PS, PSD, IL')).toBeVisible();
    await expect(page.getByText('CH, BE')).toBeVisible();
    await expect(page.getByText('PCP, L')).toBeVisible();
    await expect(
      page.getByText(/«A favor» apoia a proposta, «contra» rejeita-a e «abstenção»/)
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver no parlamento.pt' })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=INI-1001'
    );
  });

  test('loads a vote via direct link and sets SEO metadata', async ({ page }) => {
    await mockVoteApi(page);
    await page.goto('/votacoes/V-1002');

    await expect(
      page.getByRole('heading', { level: 1, name: 'Recomendação sobre a rede escolar pública' })
    ).toBeVisible();
    await expect(page.getByText('Projeto de Resolução')).toBeVisible();
    await expect(page.getByText('34/XVII')).toBeVisible();
    await expect(page.getByText('10/03/2026')).toBeVisible();
    await expect(page.getByText('BE, PCP')).toBeVisible();
    await expect(page.getByText('PS, PSD, CH, IL')).toBeVisible();

    await expect(page).toHaveTitle(/Recomendação sobre a rede escolar pública/);
    await expect(page.locator('link[rel="canonical"][data-rh="true"]')).toHaveAttribute(
      'href',
      /\/votacoes\/V-1002$/
    );
    await expect(page.locator('meta[name="description"][data-rh="true"]')).toHaveAttribute(
      'content',
      /Projeto de Resolução 34\/XVII — Rejeitado a 10\/03\/2026/
    );
  });

  test('shows the site not-found state for an unknown vote id', async ({ page }) => {
    await mockVoteApi(page);
    await page.goto('/votacoes/nao-existe-999');

    await expect(
      page.getByRole('heading', { level: 1, name: 'Este número não vem na lista' })
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow'
    );
  });

  test('copies the vote link when Web Share is unavailable and announces it', async ({
    context,
    page,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        value: undefined,
        configurable: true,
        writable: true,
      });
    });
    await mockVoteApi(page);
    await page.goto('/votacoes/V-1001');

    await expect(
      page.getByRole('heading', { level: 1, name: 'Medidas de apoio ao transporte público' })
    ).toBeVisible();

    await page.getByRole('button', { name: 'Partilhar' }).click();

    await expect(page.getByRole('status')).toHaveText('Ligação copiada.');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/\/votacoes\/V-1001$/);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no axe violations in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockVoteApi(page);
      await page.goto('/votacoes/V-1001');
      await expect(
        page.getByRole('heading', { level: 1, name: 'Medidas de apoio ao transporte público' })
      ).toBeVisible();

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(
        violations.map(
          ({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
    });
  }

  test('fits a 390px phone at 200% text without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockVoteApi(page);
    await page.goto('/votacoes/V-1001');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Medidas de apoio ao transporte público' })
    ).toBeVisible();

    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
