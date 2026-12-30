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
    type_desc: 'Projeto de Lei',
    status: 'Lei',
    submitted_at: '2025-07-01',
    legislature: 17,
    source_url: null,
    party_votes: [],
    initiative_authors: [],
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

type StepKind =
  | 'decree_published'
  | 'sent'
  | 'promulgated'
  | 'countersigned'
  | 'veto_received'
  | 'veto_read'
  | 'veto_published'
  | 'reexamined'
  | 'new_decree_voted'
  | 'confirmation_voted'
  | 'law_published';

const PHASES: Record<StepKind, [string, string]> = {
  decree_published: ['350', 'Decreto (Publicação)'],
  sent: ['370', 'Envio para promulgação'],
  promulgated: ['380', 'Promulgação'],
  countersigned: ['390', 'Referenda'],
  veto_received: ['409', 'Veto (Receção)'],
  veto_read: ['410', 'Veto (Leitura)'],
  veto_published: ['415', 'Veto (Publicação)'],
  reexamined: ['441', 'Reapreciação do decreto'],
  new_decree_voted: ['511', 'Votação novo decreto'],
  confirmation_voted: ['512', 'Confirmação do decreto'],
  law_published: ['580', 'Lei (Publicação DR)'],
};

function step(kind: StepKind, date: string, extra: Record<string, string> = {}) {
  const [code, phase] = PHASES[kind];
  return { kind, code, phase, date, vote_result: null, court_ruling: null, url: null, ...extra };
}

function decree(
  key: string,
  number: string | null,
  title: string | null,
  steps: ReturnType<typeof step>[],
  extra: Record<string, unknown> = {}
) {
  return {
    decree_key: key,
    decree_external_id: key.startsWith('evento-') ? null : key,
    legislature: 17,
    decree_number: number,
    title,
    version: 1,
    previous_decree_key: null,
    next_decree_key: null,
    law_external_id: null,
    initiative_external_ids: [] as string[],
    related_diploma_external_ids: key.startsWith('evento-') ? [] : [key],
    steps,
    is_vetoed: false,
    is_promulgated: false,
    is_awaiting_promulgation: false,
    is_confirmed_after_veto: false,
    first_step_at: steps[0]?.date ?? null,
    last_step_at: steps[steps.length - 1]?.date ?? null,
    ...extra,
  };
}

// Shaped like the rows the watcher derives from the initiatives dataset.
const DECREES = [
  decree(
    'evento-1755369',
    null,
    null,
    [step('decree_published', '2026-12-18'), step('sent', '2026-12-18')],
    { initiative_external_ids: ['357056'], is_awaiting_promulgation: true }
  ),
  decree(
    '136109',
    '124',
    'Orçamento do Estado para 2027',
    [
      step('decree_published', '2026-12-11', {
        url: 'https://debates.parlamento.pt/catalogo/r3/dar/s2a/17/02/043/2026-12-11',
      }),
      step('sent', '2026-12-16'),
    ],
    { initiative_external_ids: ['315700'], is_awaiting_promulgation: true }
  ),
  decree(
    '125428',
    '49',
    'Altera o código de exemplo',
    [
      step('decree_published', '2026-04-10'),
      step('sent', '2026-04-16'),
      step('veto_received', '2026-05-13'),
      step('veto_read', '2026-05-14'),
      step('veto_published', '2026-05-15'),
      step('reexamined', '2026-07-03'),
      step('confirmation_voted', '2026-07-03', { vote_result: 'Rejeitado' }),
    ],
    { version: 2, initiative_external_ids: ['315160'], is_vetoed: true }
  ),
  decree(
    '125427',
    '48',
    'Altera a lei de exemplo',
    [
      step('decree_published', '2026-04-10'),
      step('sent', '2026-04-16'),
      step('promulgated', '2026-05-03'),
      step('countersigned', '2026-05-06'),
      step('law_published', '2026-05-18'),
    ],
    {
      version: 2,
      previous_decree_key: '105163',
      law_external_id: '135585',
      initiative_external_ids: ['315160'],
      related_diploma_external_ids: ['105163', '125427', '135585'],
      is_promulgated: true,
    }
  ),
  decree(
    '105163',
    '17',
    'Altera a lei de exemplo',
    [
      step('decree_published', '2025-10-30'),
      step('sent', '2025-11-06'),
      step('veto_received', '2025-12-17', {
        court_ruling: 'Acórdão do Tribunal Constitucional n.º 1133/2025',
      }),
      step('veto_read', '2025-12-17'),
      step('veto_published', '2025-12-19'),
      step('reexamined', '2026-04-01'),
      step('new_decree_voted', '2026-04-01', { vote_result: 'Aprovado' }),
    ],
    {
      next_decree_key: '125427',
      initiative_external_ids: ['315160'],
      related_diploma_external_ids: ['105163', '125427', '135585'],
      is_vetoed: true,
    }
  ),
  decree(
    '125270',
    '34',
    'Registo de Transparência da Representação de Interesses',
    [
      step('decree_published', '2026-01-08', {
        url: 'https://debates.parlamento.pt/catalogo/r3/dar/s2a/17/01/122/2026-01-08',
      }),
      step('sent', '2026-01-14'),
      step('promulgated', '2026-01-21'),
      step('countersigned', '2026-01-23'),
      step('law_published', '2026-01-28'),
    ],
    {
      law_external_id: '125303',
      initiative_external_ids: ['315165'],
      related_diploma_external_ids: ['125270', '125303'],
      is_promulgated: true,
    }
  ),
  // Enough promulgated decrees for a second page of the list.
  ...Array.from({ length: 30 }, (_, index) => {
    const day = String(28 - (index % 27)).padStart(2, '0');
    return decree(
      String(104000 + index),
      String(200 + index),
      `Diploma de exemplo número ${index + 1} com um título oficial longo para ocupar duas linhas`,
      [
        step('decree_published', `2025-09-${day}`),
        step('sent', `2025-10-${day}`),
        step('promulgated', `2025-11-${day}`),
        step('countersigned', `2025-11-${day}`),
        step('law_published', `2025-12-${day}`),
      ],
      { initiative_external_ids: [String(316000 + index)], is_promulgated: true }
    );
  }),
].sort((a, b) => (b.last_step_at ?? '').localeCompare(a.last_step_at ?? ''));

const DECREE_SUMMARY = {
  legislature: 17,
  total_decrees: DECREES.length,
  sent_count: DECREES.length,
  promulgated_count: DECREES.filter((d) => d.is_promulgated).length,
  vetoed_count: DECREES.filter((d) => d.is_vetoed).length,
  awaiting_promulgation_count: DECREES.filter((d) => d.is_awaiting_promulgation).length,
  confirmed_after_veto_count: 0,
  unidentified_count: 1,
  last_synced_at: '2026-12-30T07:00:00.000Z',
};

const EMPTY_DECREE_SUMMARY = {
  legislature: 17,
  total_decrees: 0,
  sent_count: 0,
  promulgated_count: 0,
  vetoed_count: 0,
  awaiting_promulgation_count: 0,
  confirmed_after_veto_count: 0,
  unidentified_count: 0,
  last_synced_at: null,
};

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

  await page.route('**/rest/v1/rpc/get_decree_processes_summary*', async (route) => {
    if (options.missingTables) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        json: {
          code: 'PGRST202',
          message:
            'Could not find the function public.get_decree_processes_summary in the schema cache',
        },
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: options.emptyTables ? EMPTY_DECREE_SUMMARY : DECREE_SUMMARY,
    });
  });

  await page.route('**/rest/v1/decree_processes*', async (route) => {
    if (options.missingTables) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        json: {
          code: 'PGRST205',
          message: "Could not find the table 'public.decree_processes' in the schema cache",
        },
      });
      return;
    }
    const url = new URL(route.request().url());
    let rows = options.emptyTables ? [] : DECREES;
    for (const flag of [
      'is_vetoed',
      'is_awaiting_promulgation',
      'is_confirmed_after_veto',
    ] as const) {
      if (url.searchParams.get(flag) === 'eq.true') rows = rows.filter((d) => d[flag]);
    }
    for (const column of ['related_diploma_external_ids', 'initiative_external_ids'] as const) {
      const contains = url.searchParams.get(column);
      if (contains?.startsWith('cs.{')) {
        const wanted = contains.slice(4, -1).replaceAll('"', '');
        rows = rows.filter((d) => d[column].includes(wanted));
      }
    }
    // The path of a proposal asks for the decrees of its initiatives, or of the diploma itself.
    const overlap = url.searchParams.get('initiative_external_ids');
    const either = url.searchParams.get('or');
    if (overlap?.startsWith('ov.{') || either) {
      const wanted = [...(overlap ?? either ?? '').matchAll(/\d+/g)].map((match) => match[0]);
      rows = rows.filter((d) =>
        [...d.initiative_external_ids, ...d.related_diploma_external_ids].some((id) =>
          wanted.includes(id)
        )
      );
    }
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? rows.length);
    const pageRows = rows.slice(offset, offset + limit);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        // PostgREST exposes the range to the browser; without this the client sees no count.
        'access-control-expose-headers': 'Content-Range',
        'content-range': `${offset}-${Math.max(offset, offset + pageRows.length - 1)}/${rows.length}`,
      },
      json: pageRows,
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
    const ofInitiatives = url.searchParams.get('diploma_initiatives.initiative_external_id');
    if (ofInitiatives) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: DIPLOMAS.filter((d) =>
          d.diploma_initiatives.some((ref) => ofInitiatives.includes(ref.initiative_external_id))
        ),
      });
      return;
    }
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

  // Records the path of a proposal also asks for; none in this sample.
  for (const table of ['petitions', 'agenda_events', 'theme_items', 'parties']) {
    await page.route(`**/rest/v1/${table}*`, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
    });
  }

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
    const accept = route.request().headers().accept ?? '';
    if (accept.includes('vnd.pgrst.object')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: INITIATIVES[0],
      });
      return;
    }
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
    // The path of the proposal comes first: every dated step, this diploma marked as the current one.
    const path = page.getByTestId('proposal-path');
    await expect(path.getByTestId('path-steps').locator(':scope > li')).toHaveText([
      /01\/07\/2025.*Entrada na Assembleia da República/,
      /19\/12\/2025.*171 dias depois do passo anterior.*Votação: Aprovado/,
      /08\/01\/2026.*20 dias depois do passo anterior.*Publicação no Diário da Assembleia da República/,
      /14\/01\/2026.*6 dias depois do passo anterior.*Envio para promulgação/,
      /21\/01\/2026.*7 dias depois do passo anterior.*Promulgação/,
      /23\/01\/2026.*2 dias depois do passo anterior.*Referenda/,
      /28\/01\/2026.*5 dias depois do passo anterior.*Publicação em Diário da República.*Esta página/,
    ]);
    await expect(path.locator('[aria-current="step"]')).toHaveCount(1);
    await expect(path.locator('a[href="/diplomas/125303"]')).toHaveCount(0);
    await expect(
      path.getByRole('link', { name: /^Entrada na Assembleia da República/ })
    ).toHaveAttribute('href', '/initiatives/315165/details');
    await expect(
      path.getByRole('heading', { name: 'Projeto de Lei de transparência' })
    ).toBeVisible();
    await expect(path.getByRole('link', { name: /^Votação: Aprovado/ })).toHaveAttribute(
      'href',
      '/votacoes/V-9001'
    );
    await expect(path).toContainText('Reunião n.º 40');

    // The intervals between the dates are kept, each with its two ends named.
    const dates = page.getByTestId('diploma-dates');
    await expect(dates).toContainText('Da votação final ao DAR20 dias');
    await expect(dates).toContainText('Da votação final ao DR40 dias');
    await expect(page.getByText(/29 de dezembro de 2026/).first()).toBeVisible();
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

  test('shows on the initiative page the publication step linking to the canonical diploma', async ({
    page,
  }) => {
    await mockDiplomasApi(page);

    await page.goto('/initiatives/315165/details');
    const path = page.getByTestId('proposal-path');
    // The law is one step, not one for the decree record and another for the law it became.
    const lawStep = path.getByRole('link', { name: /^Publicação em Diário da República/ });
    await expect(lawStep).toHaveCount(1);
    await expect(lawStep).toHaveAttribute('href', '/diplomas/125303');
    await expect(path).toContainText('Lei n.º 5-A/2026');
    await expect(page.getByRole('heading', { name: 'Deu origem a' })).toHaveCount(0);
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

test.describe('Depois da votação', () => {
  test('shows counts, a dated timeline per decree, the three filters and pages of 30', async ({
    page,
  }) => {
    let apiBytes = 0;
    page.on('response', async (response) => {
      if (!response.url().includes('/rest/v1/')) return;
      apiBytes += (await response.body().catch(() => Buffer.alloc(0))).length;
    });
    await mockDiplomasApi(page);
    await page.goto('/diplomas');

    const section = page.locator('section#depois-da-votacao');
    await expect(
      section.getByRole('heading', { level: 2, name: 'Depois da votação' })
    ).toBeVisible();
    await expect(page.getByTestId('decrees-total')).toHaveText('36');
    await expect(page.getByTestId('decrees-sent')).toHaveText('36');
    await expect(page.getByTestId('decrees-promulgated')).toHaveText('32');
    await expect(page.getByTestId('decrees-vetoed')).toHaveText('2');
    await expect(page.getByTestId('decrees-awaiting')).toHaveText('2');
    await expect(page.getByTestId('decrees-confirmed')).toHaveText('0');
    await expect(section).toContainText('XVII Legislatura');
    await expect(section).toContainText('Dados atualizados a 30 de dezembro de 2026');
    await expect(
      section.getByRole('link', { name: 'Iniciativas no parlamento.pt' })
    ).toHaveAttribute('href', 'https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx');

    // First render: 30 decrees, and well under 300 kB of API data in total.
    await expect(section.getByTestId('decree-process')).toHaveCount(30);
    await expect(section.getByRole('status')).toContainText('A mostrar 30 de 36 decretos');
    expect(apiBytes).toBeGreaterThan(0);
    expect(apiBytes).toBeLessThan(150_000);

    // A decree the file does not number says so.
    await expect(
      section.getByRole('heading', {
        name: 'Decreto da Assembleia da República (número: sem dados)',
      })
    ).toBeVisible();

    await section.getByRole('button', { name: 'Ver mais decretos' }).click();
    await expect(section.getByTestId('decree-process')).toHaveCount(36);
    await expect(section.getByRole('button', { name: 'Ver mais decretos' })).toHaveCount(0);

    await section.getByRole('button', { name: 'Vetados' }).click();
    await expect(page).toHaveURL(/decreto=vetados/);
    await expect(section.getByTestId('decree-process')).toHaveCount(2);
    const vetoed = section
      .getByTestId('decree-process')
      .filter({ hasText: 'Decreto da Assembleia da República n.º 17/XVII' });
    await expect(vetoed.getByTestId('decree-state')).toHaveText(
      'Vetado; seguiu-se um novo decreto'
    );
    await expect(vetoed.locator('ol > li')).toHaveCount(7);
    await expect(vetoed).toContainText('17/12/2025');
    await expect(vetoed).toContainText('41 dias depois do passo anterior');
    await expect(vetoed).toContainText(
      'O registo refere: Acórdão do Tribunal Constitucional n.º 1133/2025'
    );
    await expect(vetoed.getByRole('link', { name: /ver o novo decreto/ })).toHaveAttribute(
      'href',
      '/diplomas/125427'
    );
    await expect(
      vetoed.getByRole('link', { name: /Iniciativa 315160 no parlamento.pt/ })
    ).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=315160'
    );
    // The other vetoed decree names no ruling, so none is shown for it.
    const other = section
      .getByTestId('decree-process')
      .filter({ hasText: 'Decreto da Assembleia da República n.º 49/XVII' });
    await expect(other).not.toContainText('Tribunal Constitucional');
    await expect(other).toContainText('Resultado da votação: Rejeitado');
    await expect(section).not.toContainText(/veto político/i);

    await section.getByRole('button', { name: 'À espera de promulgação' }).click();
    await expect(page).toHaveURL(/decreto=a-espera/);
    await expect(section.getByTestId('decree-process')).toHaveCount(2);
    await expect(section.getByTestId('decree-state').first()).toHaveText(
      'Enviado para promulgação; sem resposta registada'
    );

    await section.getByRole('button', { name: 'Confirmados depois de veto' }).click();
    await expect(page).toHaveURL(/decreto=confirmados/);
    await expect(section.getByTestId('decree-process')).toHaveCount(0);
    await expect(section.getByText('Não há decretos com este filtro.')).toBeVisible();

    // A filtered address can be opened directly.
    await page.goto('/diplomas?decreto=vetados');
    await expect(section.getByRole('button', { name: 'Vetados' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(section.getByTestId('decree-process')).toHaveCount(2);

    // From another page, the hash brings the reader to the decrees and not to the top.
    await page.goto('/jornalistas');
    await page.getByRole('link', { name: /foram vetados pelo Presidente/ }).click();
    await expect(
      page.getByRole('heading', { name: 'Depois da votação', exact: true })
    ).toBeInViewport();
  });

  for (const state of ['emptyTables', 'missingTables'] as const) {
    test(`says «sem dados», never zero, with ${state}`, async ({ page }) => {
      await mockDiplomasApi(page, { [state]: true });
      await page.goto('/diplomas');

      for (const id of [
        'decrees-total',
        'decrees-sent',
        'decrees-promulgated',
        'decrees-vetoed',
        'decrees-awaiting',
        'decrees-confirmed',
      ]) {
        await expect(page.getByTestId(id)).toHaveText('sem dados');
      }
      await expect(
        page.getByText('Sem dados de decretos disponíveis nesta base de dados.')
      ).toBeVisible();
      await expect(page.getByTestId('decree-process')).toHaveCount(0);
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  }

  test('shows the steps of the decree in the path, on the diploma page and on the initiative page', async ({
    page,
  }) => {
    await mockDiplomasApi(page);
    await page.goto('/diplomas/125303');

    const path = page.getByTestId('proposal-path');
    await expect(path.getByTestId('path-decree')).toHaveCount(1);
    await expect(path.getByTestId('path-decree')).toContainText(
      'Decreto da Assembleia da República n.º 34/XVII'
    );
    await expect(path.getByTestId('decree-state')).toHaveText('Publicado como lei');
    // The steps of the decree, in the one timeline of the page.
    await expect(path.getByTestId('path-steps').locator(':scope > li')).toHaveText([
      /Entrada na Assembleia da República/,
      /Votação: Aprovado/,
      /08\/01\/2026.*Publicação no Diário da Assembleia da República/,
      /14\/01\/2026.*6 dias depois do passo anterior.*Envio para promulgação/,
      /21\/01\/2026.*7 dias depois do passo anterior.*Promulgação/,
      /23\/01\/2026.*2 dias depois do passo anterior.*Referenda/,
      /28\/01\/2026.*5 dias depois do passo anterior.*Publicação em Diário da República/,
    ]);
    await expect(path).toContainText('Dados atualizados a 30 de dezembro de 2026');
    await expect(path.getByRole('link', { name: 'Iniciativas no parlamento.pt' })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx'
    );
    await expect(path.getByRole('link', { name: /^Iniciativa no parlamento.pt/ })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=315165'
    );
    // One timeline on the page, not a second section repeating it.
    await expect(page.getByRole('heading', { name: 'Depois da votação' })).toHaveCount(0);

    await page.goto('/initiatives/315165/details');
    await expect(path.getByTestId('decree-state')).toHaveText('Publicado como lei');
    await expect(path.getByTestId('path-steps').locator(':scope > li')).toHaveCount(6);
    await expect(path.locator('[aria-current="step"]')).toContainText(
      'Entrada na Assembleia da República'
    );
  });

  test('leaves the initiative page as it was when the table is missing', async ({ page }) => {
    await mockDiplomasApi(page, { missingTables: true });
    await page.goto('/initiatives/315165/details');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Depois da votação' })).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    // A table that does not exist yet is no record, not a failure of the path.
    await expect(page.getByTestId('proposal-path')).toBeVisible();
    await expect(page.getByTestId('path-incomplete')).toHaveCount(0);
  });

  const ROUTES = ['/diplomas?decreto=vetados', '/diplomas/125303', '/initiatives/315165/details'];

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no axe violations with decree timelines in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockDiplomasApi(page);

      for (const route of ROUTES) {
        await page.goto(route);
        await expect(
          page.getByTestId('decree-process').or(page.getByTestId('path-decree')).first()
        ).toBeVisible();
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

  for (const route of ROUTES) {
    test(`${route} with decree timelines fits a 390px phone at 200% text`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await mockDiplomasApi(page);
      await page.goto(route);
      await expect(
        page.getByTestId('decree-process').or(page.getByTestId('path-decree')).first()
      ).toBeVisible();
      await expect(page.getByRole('main').getByText('A carregar')).toHaveCount(0);

      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test('the filters and the list work by keyboard', async ({ page }) => {
    await mockDiplomasApi(page);
    await page.goto('/diplomas');
    const section = page.locator('section#depois-da-votacao');
    await expect(section.getByTestId('decree-process')).toHaveCount(30);

    const vetoed = section.getByRole('button', { name: 'Vetados' });
    await vetoed.focus();
    await page.keyboard.press('Enter');
    await expect(vetoed).toHaveAttribute('aria-pressed', 'true');
    await expect(vetoed).toBeFocused();
    await expect(section.getByTestId('decree-process')).toHaveCount(2);

    await section.getByRole('button', { name: 'Todos' }).focus();
    await page.keyboard.press('Space');
    await expect(section.getByTestId('decree-process')).toHaveCount(30);
    const more = section.getByRole('button', { name: 'Ver mais decretos' });
    await more.focus();
    await page.keyboard.press('Enter');
    await expect(section.getByTestId('decree-process')).toHaveCount(36);
    // Focus lands on the first decree that was added.
    await expect(section.locator('h3').nth(30)).toBeFocused();
  });
});
