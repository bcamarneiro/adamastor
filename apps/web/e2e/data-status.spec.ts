import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const RECENT_ISO = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
const STALE_ISO = new Date(Date.now() - 72 * 3600 * 1000).toISOString();

const MOCK_SYNC_STATE = [
  {
    dataset: 'agenda',
    hash: 'hash-agenda',
    file_size: 12973,
    last_synced_at: RECENT_ISO,
    last_changed_at: RECENT_ISO,
  },
  {
    dataset: 'atividades',
    hash: 'hash-atividades',
    file_size: 1492369,
    last_synced_at: RECENT_ISO,
    last_changed_at: RECENT_ISO,
  },
  {
    dataset: 'informacao_base',
    hash: 'hash-base',
    file_size: 566117,
    last_synced_at: RECENT_ISO,
    last_changed_at: RECENT_ISO,
  },
  {
    dataset: 'iniciativas',
    hash: 'hash-iniciativas',
    file_size: 107347682,
    last_synced_at: STALE_ISO,
    last_changed_at: STALE_ISO,
  },
];

const MOCK_SUMMARY = {
  active_deputies_total: 230,
  deputies_total: 1446,
  parties_total: 10,
  districts_total: 22,
  initiatives_total: 2525,
  party_votes_total: 2540,
  plenary_meetings_total: 60,
  plenary_attendance_total: 13500,
  deputy_biographies_total: 215,
  deputy_roles_total: 42,
  deputy_party_history_total: 250,
  deputy_status_history_total: 410,
  latest_attendance_at: RECENT_ISO,
  latest_biography_at: RECENT_ISO,
  deputies_without_photo: 3,
  deputies_without_biography: 15,
  deputies_without_attendance: 4,
  initiatives_without_votes: 715,
  votes_without_party_detail: 4,
};

const MOCK_PARTIES = [
  { id: 'p-1', external_id: '1', acronym: 'PS', name: 'Partido Socialista', color: '#E03E52' },
  {
    id: 'p-2',
    external_id: '2',
    acronym: 'PSD',
    name: 'Partido Social Democrata',
    color: '#F36C21',
  },
];

const MOCK_VOTES = [
  {
    external_id: 'V-2001',
    initiative_id: '00000000-0000-0000-0000-000000002001',
    session_number: 18,
    voted_at: '2026-03-20',
    result: 'approved',
    is_unanimous: false,
    parties_favor: ['PS', 'PSD'],
    parties_against: ['CH'],
    parties_abstain: ['IL'],
    initiatives: {
      external_id: 'INI-2001',
      number: '45/XVII',
      type: 'Projeto de Lei',
      title: 'Apoio à habitação jovem; medida transitória',
    },
  },
];

async function mockDataStatusApi(page: Page, options: { missingSummary?: boolean } = {}) {
  await page.route('**/rest/v1/sync_state*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: MOCK_SYNC_STATE,
    });
  });

  await page.route('**/rest/v1/data_status_summary*', async (route) => {
    if (options.missingSummary) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        json: { code: 'PGRST205', message: 'Could not find table data_status_summary' },
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: MOCK_SUMMARY,
    });
  });

  await page.route('**/rest/v1/parties*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: MOCK_PARTIES,
    });
  });

  await page.route('**/rest/v1/party_votes*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: MOCK_VOTES,
    });
  });
}

test.describe('Estado dos dados (/dados)', () => {
  test('tells programmers and AI assistants where the MCP endpoint is, with its tools and rules', async ({
    page,
  }) => {
    await mockDataStatusApi(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dados');

    await page.getByRole('link', { name: 'Para programadores' }).click();
    const section = page.locator('#programadores');
    await expect(
      section.getByRole('heading', { level: 2, name: 'Para programadores e assistentes de IA' })
    ).toBeInViewport();
    await expect(section.getByTestId('mcp-endpoint')).toHaveText(
      'https://debaixo-dolho.vercel.app/api/mcp'
    );
    await expect(section.getByTestId('mcp-tools').getByRole('listitem')).toHaveCount(11);
    await expect(section.getByText('obter_votacao', { exact: true })).toBeVisible();
    await expect(section.getByText(/Nunca são atribuídas a um deputado/)).toBeVisible();
    await expect(section.getByText(/vem como «sem dados», nunca como zero/)).toBeVisible();

    // Nothing in the section is wider than a phone, long address included.
    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflows).toBe(false);

    const axe = await new AxeBuilder({ page })
      .include('#programadores')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axe.violations).toEqual([]);

    // The summary for language models is a plain file, served as it is.
    const llms = await page.request.get('/llms.txt');
    expect(llms.status()).toBe(200);
    expect(await llms.text()).toContain("# Debaixo d'olho");
    await expect(page.locator('link[rel="describedby"]')).toHaveAttribute('href', '/llms.txt');
  });

  test('is linked from the footer and /metodologia, and shows datasets, stale warning, gaps, and corrections', async ({
    page,
  }) => {
    await mockDataStatusApi(page);

    await page.goto('/metodologia');
    const methodologyLink = page.getByRole('link', { name: 'Estado dos dados' }).first();
    await expect(methodologyLink).toHaveAttribute('href', '/dados');

    const footerLink = page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Estado dos dados' });
    await expect(footerLink).toHaveAttribute('href', '/dados');
    await footerLink.click();

    await expect(page).toHaveURL(/\/dados$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Estado dos dados' })).toBeVisible();

    // Stale >48h notice in plain text
    await expect(page.getByText(/Sem verificação há mais de 48 horas\./)).toBeVisible();

    // Counted gaps with scope
    await expect(page.getByTestId('gap-count-deputies_without_photo')).toHaveText('3 de 230');
    await expect(page.getByTestId('gap-count-initiatives_without_votes')).toHaveText(
      /715 de 2\s?525/
    );
    await expect(page.getByTestId('gap-count-votes_without_party_detail')).toHaveText(
      /4 de 2\s?540/
    );
    await expect(page.getByText(/Esta data só muda quando há reuniões plenárias\./)).toBeVisible();
    await expect(page.getByText('Último registo guardado').first()).toBeVisible();
    await expect(page.getByText('sem contagem').first()).toBeVisible();

    // Reusable "Como verificar este número" disclosure
    const verifyTrigger = page.getByText('Como verificar este número').first();
    await verifyTrigger.click();
    await expect(page.getByText('Fonte oficial:').first()).toBeVisible();

    // Errata log entries
    await expect(
      page.getByText(/Vinte reuniões plenárias da XVII Legislatura gravadas como XVI/)
    ).toBeVisible();
  });

  test('renders "sem dados" cleanly when the summary view is missing', async ({ page }) => {
    await mockDataStatusApi(page, { missingSummary: true });
    await page.goto('/dados');

    await expect(page.getByRole('heading', { level: 1, name: 'Estado dos dados' })).toBeVisible();
    await expect(page.getByTestId('gap-count-deputies_without_photo')).toHaveText('sem dados');
    await expect(page.getByTestId('gap-count-votes_without_party_detail')).toHaveText('sem dados');
  });

  test('downloads a UTF-8 BOM semicolon CSV for a public table on /dados', async ({ page }) => {
    await mockDataStatusApi(page);
    await page.goto('/dados');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Descarregar CSV — Partidos/i }).click(),
    ]);

    expect(download.suggestedFilename()).toBe('debaixo-dolho-partidos.csv');
    const filePath = await download.path();
    expect(filePath).toBeTruthy();

    const buffer = await readFile(filePath as string);
    // UTF-8 BOM: EF BB BF
    expect([buffer[0], buffer[1], buffer[2]]).toEqual([0xef, 0xbb, 0xbf]);
    const text = buffer.subarray(3).toString('utf8');
    expect(text).toContain('id;external_id;acronym;name;color');
    expect(text).toContain('PS;Partido Socialista');
  });

  test('downloads filtered votes as UTF-8 BOM semicolon CSV on /votacoes', async ({ page }) => {
    await mockDataStatusApi(page);
    await page.goto('/votacoes?partido=PS&resultado=aprovado');

    await expect(
      page.getByRole('link', {
        name: 'Apoio à habitação jovem; medida transitória',
        exact: true,
      })
    ).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Descarregar CSV' }).click(),
    ]);

    expect(download.suggestedFilename()).toBe('debaixo-dolho-votacoes-filtradas.csv');
    const filePath = await download.path();
    expect(filePath).toBeTruthy();

    const buffer = await readFile(filePath as string);
    expect([buffer[0], buffer[1], buffer[2]]).toEqual([0xef, 0xbb, 0xbf]);
    const text = buffer.subarray(3).toString('utf8');
    expect(text).toContain('voted_at;vote_external_id;');
    expect(text).not.toContain('is_unanimous');
    expect(text).toContain('"Apoio à habitação jovem; medida transitória"');
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no axe violations in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockDataStatusApi(page);
      await page.goto('/dados');
      await expect(page.getByRole('heading', { level: 1, name: 'Estado dos dados' })).toBeVisible();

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
    await mockDataStatusApi(page);
    await page.goto('/dados');
    await expect(page.getByRole('heading', { level: 1, name: 'Estado dos dados' })).toBeVisible();

    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
