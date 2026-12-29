import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const SUMMARY = {
  legislature: 17,
  total_canonical: 556,
  total_raw: 1074,
  superseded_count: 518,
  published_dr_count: 515,
  not_published_dr_count: 7,
  deliberacoes_count: 34,
  by_type: [
    { type: 'Resolução da Assembleia da República', count: 398, published_dr: 398 },
    { type: 'Lei', count: 114, published_dr: 114 },
    { type: 'Deliberação', count: 34, published_dr: 0 },
    { type: 'Decreto da Assembleia da República', count: 5, published_dr: 0 },
    { type: 'Lei Orgânica', count: 3, published_dr: 3 },
    { type: 'Resolução', count: 2, published_dr: 0 },
  ],
  available_years: [2026, 2025],
  median_days_vote_to_dr: 24,
  median_sample_count: 280,
  last_synced_at: '2026-12-29T07:00:00.000Z',
};

const EMPTY_SUMMARY = {
  legislature: 17,
  total_canonical: 0,
  total_raw: 0,
  superseded_count: 0,
  published_dr_count: 0,
  not_published_dr_count: 0,
  deliberacoes_count: 0,
  by_type: [],
  available_years: [],
  median_days_vote_to_dr: null,
  median_sample_count: 0,
  last_synced_at: null,
};

const DIPLOMAS = [
  {
    external_id: '125303',
    type: 'Lei',
    type_code: 'L',
    number: '5-A',
    civil_year: 2026,
    session: 1,
    legislature: 17,
    title: 'Registo de Transparência da Representação de Interesses',
    text_url: 'https://app.parlamento.pt/webutils/docs/lei-5-a-2026.pdf',
    observations: null,
    is_published_dr: true,
    published_at: '2026-01-28',
    dr_number: '19',
    dr_type: 'DR I série',
    dr_url: 'http://data.dre.pt/eli/diario/1/19/2026/0/pt/html',
    dar_published_at: '2026-01-08',
    dar_number: '122',
    dar_url: 'https://debates.parlamento.pt/catalogo/r3/dar/s2a/17/01/122/2026-01-08',
    decree_external_id: '125270',
    decree_number: '34',
    decree_year: 2026,
    activity_date: '2026-01-28',
    superseded_by_external_id: null,
    publications: [
      {
        date: '2026-01-28',
        number: '19',
        type: 'DR I série',
        type_code: 'M',
        is_dr: true,
        is_dar: false,
        supplement: null,
        observations: null,
        url: 'http://data.dre.pt/eli/diario/1/19/2026/0/pt/html',
      },
    ],
    diploma_initiatives: [
      {
        initiative_external_id: '315165',
        initiative_number: '46',
        initiative_type: 'J',
        initiative_text_url: 'https://app.parlamento.pt/webutils/docs/ini-46.pdf',
      },
    ],
  },
  {
    external_id: '136109',
    type: 'Decreto da Assembleia da República',
    type_code: 'D',
    number: '124',
    civil_year: 2026,
    session: 2,
    legislature: 17,
    title: 'Orçamento do Estado para 2027',
    text_url: 'https://app.parlamento.pt/webutils/docs/dec-124-2026.pdf',
    observations: null,
    is_published_dr: false,
    published_at: null,
    dr_number: null,
    dr_type: null,
    dr_url: null,
    dar_published_at: '2026-12-11',
    dar_number: '43',
    dar_url: 'https://debates.parlamento.pt/catalogo/r3/dar/s2a/17/02/043/2026-12-11',
    decree_external_id: null,
    decree_number: null,
    decree_year: null,
    activity_date: '2026-12-11',
    superseded_by_external_id: null,
    publications: [
      {
        date: '2026-12-11',
        number: '43',
        type: 'DAR II série A',
        type_code: 'A',
        is_dr: false,
        is_dar: true,
        supplement: null,
        observations: null,
        url: 'https://debates.parlamento.pt/catalogo/r3/dar/s2a/17/02/043/2026-12-11',
      },
    ],
    diploma_initiatives: [],
  },
  {
    external_id: '105019',
    type: 'Deliberação',
    type_code: 'B',
    number: '4-PL',
    civil_year: 2025,
    session: 1,
    legislature: 17,
    title: 'Prorrogação do período normal de funcionamento da Assembleia da República',
    text_url: 'https://app.parlamento.pt/webutils/docs/delib-4-pl-2025.pdf',
    observations: null,
    is_published_dr: false,
    published_at: null,
    dr_number: null,
    dr_type: null,
    dr_url: null,
    dar_published_at: '2025-06-03',
    dar_number: '1',
    dar_url: 'https://debates.parlamento.pt/catalogo/r3/dar/s2a/17/01/001S1/2025-06-03',
    decree_external_id: null,
    decree_number: null,
    decree_year: null,
    activity_date: '2025-06-03',
    superseded_by_external_id: null,
    publications: [],
    diploma_initiatives: [],
  },
  {
    external_id: '125270',
    type: 'Decreto da Assembleia da República',
    type_code: 'D',
    number: '34',
    civil_year: 2026,
    session: 1,
    legislature: 17,
    title: 'Registo de Transparência da Representação de Interesses',
    text_url: 'https://app.parlamento.pt/webutils/docs/dec-34-2026.pdf',
    observations: null,
    is_published_dr: false,
    published_at: null,
    dr_number: null,
    dr_type: null,
    dr_url: null,
    dar_published_at: '2026-01-08',
    dar_number: '122',
    dar_url: 'https://debates.parlamento.pt/catalogo/r3/dar/s2a/17/01/122/2026-01-08',
    decree_external_id: null,
    decree_number: null,
    decree_year: null,
    activity_date: '2026-01-08',
    superseded_by_external_id: '125303',
    publications: [],
    diploma_initiatives: [
      {
        initiative_external_id: '315165',
        initiative_number: '46',
        initiative_type: 'J',
        initiative_text_url: null,
      },
    ],
  },
];

const INITIATIVES = [
  {
    id: '00000000-0000-0000-0000-000000031516',
    external_id: '315165',
    title: 'Projeto de Lei de transparência',
    number: '46',
    type: 'Projeto de Lei',
    status: 'Lei',
    submitted_at: '2025-07-01',
  },
];

const VOTES = [
  {
    external_id: 'V-9001',
    initiative_id: '00000000-0000-0000-0000-000000031516',
    session_number: 40,
    voted_at: '2025-12-19',
    result: 'approved',
    is_unanimous: false,
    parties_favor: ['PSD', 'PS'],
    parties_against: [],
    parties_abstain: ['CH'],
  },
];

interface MockOptions {
  missingTables?: boolean;
  emptyTables?: boolean;
  failVotes?: boolean;
}

async function mockDiplomasApi(page: Page, options: MockOptions = {}) {
  await page.route('**/rest/v1/sync_state*', async (route) => {
    const url = new URL(route.request().url());
    const accept = route.request().headers().accept ?? '';
    const isDiplomas = url.searchParams.get('dataset') === 'eq.diplomas';
    const row = options.emptyTables
      ? null
      : { last_synced_at: isDiplomas ? '2026-12-29T07:00:00.000Z' : new Date().toISOString() };

    if (accept.includes('vnd.pgrst.object')) {
      await route.fulfill({ status: 200, contentType: 'application/json', json: row });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: row ? [row] : [],
    });
  });

  await page.route('**/rest/v1/rpc/get_diplomas_summary*', async (route) => {
    if (options.missingTables) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        json: {
          code: 'PGRST202',
          message: 'Could not find the function public.get_diplomas_summary in the schema cache',
        },
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: options.emptyTables ? EMPTY_SUMMARY : SUMMARY,
    });
  });

  await page.route('**/rest/v1/diplomas*', async (route) => {
    if (options.missingTables) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        json: {
          code: 'PGRST205',
          message: "Could not find the table 'public.diplomas' in the schema cache",
        },
      });
      return;
    }

    if (options.emptyTables) {
      const accept = route.request().headers().accept ?? '';
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'content-range': '*/0' },
        json: accept.includes('vnd.pgrst.object') ? null : [],
      });
      return;
    }

    const url = new URL(route.request().url());
    const extEq = url.searchParams.get('external_id');
    if (extEq?.startsWith('eq.')) {
      const targetId = extEq.slice(3);
      const found = DIPLOMAS.find((d) => d.external_id === targetId);
      const accept = route.request().headers().accept ?? '';
      if (accept.includes('vnd.pgrst.object')) {
        if (!found) {
          await route.fulfill({ status: 406, contentType: 'application/json', json: null });
          return;
        }
        await route.fulfill({ status: 200, contentType: 'application/json', json: found });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: found ? [found] : [],
      });
      return;
    }

    let rows = DIPLOMAS.filter((d) => d.superseded_by_external_id === null);
    for (const typeParam of url.searchParams.getAll('type')) {
      if (typeParam.startsWith('eq.')) {
        rows = rows.filter((d) => d.type === typeParam.slice(3));
      } else if (typeParam.startsWith('neq.')) {
        rows = rows.filter((d) => d.type !== typeParam.slice(4));
      }
    }
    const drEq = url.searchParams.get('is_published_dr');
    if (drEq === 'eq.true') rows = rows.filter((d) => d.is_published_dr);
    if (drEq === 'eq.false') rows = rows.filter((d) => !d.is_published_dr);
    const yearEq = url.searchParams.get('civil_year');
    if (yearEq?.startsWith('eq.')) {
      rows = rows.filter((d) => d.civil_year === Number(yearEq.slice(3)));
    }
    const titleFilter = url.searchParams.get('title');
    if (titleFilter?.startsWith('imatch.')) {
      const rx = new RegExp(titleFilter.slice('imatch.'.length), 'i');
      rows = rows.filter((d) => rx.test(d.title));
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` },
      json: rows,
    });
  });

  await page.route('**/rest/v1/diploma_initiatives*', async (route) => {
    if (options.missingTables) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        json: {
          code: 'PGRST205',
          message: "Could not find the table 'public.diploma_initiatives'",
        },
      });
      return;
    }
    if (options.emptyTables) {
      await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
      return;
    }
    const url = new URL(route.request().url());
    const iniEq = url.searchParams.get('initiative_external_id');
    if (iniEq === 'eq.315165') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: [{ diplomas: DIPLOMAS[0] }, { diplomas: DIPLOMAS[3] }],
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
  });

  await page.route('**/rest/v1/initiatives*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', json: INITIATIVES });
  });

  await page.route('**/rest/v1/party_votes*', async (route) => {
    if (options.failVotes) {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        json: { message: 'database error' },
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', json: VOTES });
  });
}

test.describe('Do voto à lei (/diplomas)', () => {
  test('renders facts (7 without DR, excluding Deliberações), legal numbers with suffixes, URL filters, and navigates to the diploma timeline', async ({
    page,
  }) => {
    await mockDiplomasApi(page);
    await page.goto('/diplomas');

    await expect(page.getByRole('heading', { level: 1, name: 'Do voto à lei' })).toBeVisible();
    await expect(page.getByTestId('diplomas-total')).toHaveText('556');
    await expect(page.getByTestId('diplomas-published-dr')).toHaveText('515');
    await expect(page.getByTestId('diplomas-not-published-dr')).toHaveText('7');
    await expect(page.getByTestId('diplomas-median-days')).toHaveText('24 dias');
    await expect(page.getByText('Lei n.º 5-A/2026')).toBeVisible();
    await expect(page.getByText('Deliberação n.º 4-PL/2025')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Como contamos' })).toBeVisible();

    // Filter to unpublished DR-eligible diplomas: excludes Deliberação 4-PL/2025
    await page.getByRole('button', { name: 'Sem publicação em DR' }).click();
    await expect(page).toHaveURL(/estado=por-publicar/);
    await expect(
      page.getByRole('link', { name: 'Orçamento do Estado para 2027', exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole('link', {
        name: 'Prorrogação do período normal de funcionamento da Assembleia da República',
        exact: true,
      })
    ).toHaveCount(0);
    await expect(
      page.getByRole('link', {
        name: 'Registo de Transparência da Representação de Interesses',
        exact: true,
      })
    ).toHaveCount(0);

    // Clear filters and open the published Law detail page
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(page).toHaveURL(/\/diplomas$/);
    await page
      .getByRole('link', {
        name: 'Registo de Transparência da Representação de Interesses',
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(/\/diplomas\/125303$/);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Registo de Transparência da Representação de Interesses',
      })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Publicação no Diário da Assembleia da República' })
    ).toBeVisible();
    await expect(page.getByText('20 dias entre a votação final e o DAR')).toBeVisible();
    await expect(page.getByText('40 dias desde a votação final')).toBeVisible();
    await expect(page.getByText(/29 de dezembro de 2026/).first()).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Projeto de Lei de transparência', exact: true })
    ).toHaveAttribute('href', '/initiatives/315165/details');
    await expect(
      page.getByRole('link', { name: '19/12/2025 — Aprovado (reunião n.º 40)' })
    ).toHaveAttribute('href', '/votacoes/V-9001');
  });

  test('falls back cleanly to «sem dados» when diplomas tables are empty', async ({ page }) => {
    await mockDiplomasApi(page, { emptyTables: true });
    await page.goto('/diplomas');

    await expect(page.getByRole('heading', { level: 1, name: 'Do voto à lei' })).toBeVisible();
    await expect(page.getByTestId('diplomas-total')).toHaveText('sem dados');
    await expect(page.getByTestId('diplomas-published-dr')).toHaveText('sem dados');
    await expect(page.getByTestId('diplomas-not-published-dr')).toHaveText('sem dados');
    await expect(page.getByTestId('diplomas-median-days')).toHaveText('sem dados');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('falls back cleanly to «sem dados» when diplomas tables are missing', async ({ page }) => {
    await mockDiplomasApi(page, { missingTables: true });
    await page.goto('/diplomas');

    await expect(page.getByRole('heading', { level: 1, name: 'Do voto à lei' })).toBeVisible();
    await expect(page.getByTestId('diplomas-total')).toHaveText('sem dados');
    await expect(page.getByTestId('diplomas-published-dr')).toHaveText('sem dados');
    await expect(page.getByTestId('diplomas-not-published-dr')).toHaveText('sem dados');
    await expect(page.getByTestId('diplomas-median-days')).toHaveText('sem dados');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('shows error state with retry when party_votes query fails on diploma detail', async ({
    page,
  }) => {
    await mockDiplomasApi(page, { failVotes: true });
    await page.goto('/diplomas/125303');

    await expect(page.getByRole('alert')).toContainText('Não foi possível carregar este diploma.');
    await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  });

  test('shows «Deu origem a» on the initiative details page linking to the canonical diploma', async ({
    page,
  }) => {
    await mockDiplomasApi(page);
    await page.route('**/iniciativas*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: [
          {
            IniId: '315165',
            IniNr: '46',
            IniTitulo: 'Projeto de Lei de transparência',
            description: '',
            IniTipo: 'J',
            IniDescTipo: 'Projeto de Lei',
            IniLeg: 'XVII',
            IniEventos: [
              { OevId: '1', CodigoFase: '10', Fase: 'Entrada', DataFase: '2025-07-01' },
              { OevId: '2', CodigoFase: '90', Fase: 'Lei (Publicação DR)', DataFase: '2026-01-28' },
            ],
          },
        ],
      });
    });

    await page.goto('/initiatives/315165/details');
    await expect(page.getByRole('heading', { name: 'Deu origem a' })).toBeVisible();
    // Superseded Decreto (125270) is deduplicated so only canonical Lei 5-A/2026 is linked
    const diplomaLink = page.getByRole('link', { name: 'Lei n.º 5-A/2026' });
    await expect(diplomaLink).toBeVisible();
    await expect(diplomaLink).toHaveAttribute('href', '/diplomas/125303');
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no axe violations on /diplomas and /diplomas/:id in ${colorScheme} mode`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockDiplomasApi(page);

      for (const route of ['/diplomas', '/diplomas/125303']) {
        await page.goto(route);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByRole('main').getByText('A carregar')).toHaveCount(0);

        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze();
        expect(
          violations.map(
            ({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`
          )
        ).toEqual([]);
      }
    });
  }

  for (const route of ['/diplomas', '/diplomas/125303']) {
    test(`${route} fits a 390px phone at 200% text without horizontal overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await mockDiplomasApi(page);
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('main').getByText('A carregar')).toHaveCount(0);

      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
