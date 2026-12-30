import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

interface MockListRow {
  id: string;
  question_id: string;
  external_id: string;
  number: string;
  legislature: number;
  legislature_roman: string;
  session: number;
  subject: string;
  submitted_at: string;
  document_url: string | null;
  official_url: string;
  addressee_index: number;
  entity_name: string | null;
  sent_at: string;
  is_extended: boolean;
  extended_at: string | null;
  extension_days: number | null;
  answered_at: string | null;
  answer_entity: string | null;
  answer_url: string | null;
  deadline_date: string;
  first_author_name: string | null;
  first_author_group: string | null;
  author_count: number;
  author_groups: string[];
  /** Internal only for server-side mock matching; never returned in the wire payload. */
  _searchText: string;
}

const MOCK_LIST_ROWS: MockListRow[] = [
  {
    id: 'addr-3',
    question_id: 'q-3',
    external_id: '200003',
    number: '140',
    legislature: 17,
    legislature_roman: 'XVII',
    session: 1,
    subject: 'Manutenção ferroviária na linha do Oeste',
    submitted_at: TODAY_ISO,
    document_url: null,
    official_url:
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=200003',
    addressee_index: 0,
    entity_name: 'Ministro das Infraestruturas e Habitação',
    sent_at: TODAY_ISO,
    is_extended: false,
    extended_at: null,
    extension_days: null,
    answered_at: null,
    answer_entity: null,
    answer_url: null,
    deadline_date: '2099-01-30',
    first_author_name: 'Ana Costa',
    first_author_group: 'PS',
    author_count: 1,
    author_groups: ['PS'],
    _searchText:
      'Manutenção ferroviária na linha do Oeste 140 Ministro das Infraestruturas e Habitação Ana Costa PS',
  },
  {
    id: 'addr-1',
    question_id: 'q-1',
    external_id: '187797',
    number: '50',
    legislature: 17,
    legislature_roman: 'XVII',
    session: 1,
    subject: 'Qualidade da água nas bacias hidrográficas do Sul',
    submitted_at: '2026-09-30',
    document_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?fich=pergunta-1.pdf',
    official_url:
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797',
    addressee_index: 0,
    entity_name: 'Ministra do Ambiente e Energia',
    sent_at: '2026-10-01',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    answered_at: '2026-10-29',
    answer_entity: 'Ministra do Ambiente e Energia',
    answer_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?fich=resposta-1.pdf',
    deadline_date: '2026-10-31',
    first_author_name: 'Ana Costa',
    first_author_group: 'PS',
    author_count: 1,
    author_groups: ['PS'],
    _searchText:
      'Qualidade da água nas bacias hidrográficas do Sul 50 Ministra do Ambiente e Energia Ana Costa PS',
  },
  {
    id: 'addr-2',
    question_id: 'q-2',
    external_id: '200002',
    number: '80',
    legislature: 17,
    legislature_roman: 'XVII',
    session: 1,
    subject: 'Tempo de espera nas urgências de Évora',
    submitted_at: '2026-07-09',
    document_url: null,
    official_url:
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=200002',
    addressee_index: 0,
    entity_name: 'Ministra da Saúde',
    sent_at: '2026-07-10',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    answered_at: null,
    answer_entity: null,
    answer_url: null,
    deadline_date: '2026-08-09',
    first_author_name: 'João Silva',
    first_author_group: 'IL',
    author_count: 9,
    author_groups: ['IL'],
    _searchText: 'Tempo de espera nas urgências de Évora 80 Ministra da Saúde João Silva IL',
  },
];

const MOCK_SUMMARY_RPC = {
  totals: {
    sent: 3,
    answered: 1,
    awaiting: 1,
    overdue: 1,
    excludedWithdrawn: 0,
    excludedReturned: 0,
    excludedUnsent: 0,
    medianAnswerDays: 28,
  },
  byMinistry: [
    {
      entityName: 'Ministra da Saúde',
      sent: 1,
      answered: 0,
      awaiting: 0,
      overdue: 1,
      medianAnswerDays: null,
    },
    {
      entityName: 'Ministra do Ambiente e Energia',
      sent: 1,
      answered: 1,
      awaiting: 0,
      overdue: 0,
      medianAnswerDays: 28,
    },
    {
      entityName: 'Ministro das Infraestruturas e Habitação',
      sent: 1,
      answered: 0,
      awaiting: 1,
      overdue: 0,
      medianAnswerDays: null,
    },
  ],
  byGroup: [
    { group: 'IL', questions: 1 },
    { group: 'PS', questions: 2 },
  ],
  unattributedEntityCount: 0,
  latestRecordDate: TODAY_ISO,
};

/** Attach a listener that fails the test on any 4xx/5xx from the mocked PostgREST API. */
function trackApiErrors(page: Page): string[] {
  const failures: string[] = [];
  page.on('response', (res) => {
    if (res.url().includes('/rest/v1/') && res.status() >= 400) {
      failures.push(`${res.status()} ${res.request().method()} ${res.url()}`);
    }
  });
  return failures;
}

async function mockCommonRoutes(page: Page) {
  await page.route('**/rest/v1/parties*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        { acronym: 'PS', color: '#f06292' },
        { acronym: 'IL', color: '#00aeef' },
      ]),
    })
  );

  // Strict schema check on sync_state: column is `dataset`, never `dataset_name`.
  await page.route('**/rest/v1/sync_state*', (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.has('dataset_name')) {
      return route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          code: '42703',
          message: 'column sync_state.dataset_name does not exist',
        }),
      });
    }
    if (url.searchParams.get('dataset') === 'eq.requerimentos') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ last_synced_at: '2026-12-29T07:00:00Z' }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ last_synced_at: '2026-12-29T07:00:00Z' }]),
    });
  });
}

async function mockQuestionsEndpoints(page: Page, rows: MockListRow[] = MOCK_LIST_ROWS) {
  // The list links the authors the database matched to a deputy; the mocked ids are not uuids.
  await page.route('**/rest/v1/government_question_authors*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ question_id: 'q-1', deputy_id: 'dep-1', author_name: 'Ana Costa' }]),
    })
  );

  await page.route('**/rest/v1/rpc/get_government_questions_summary*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_SUMMARY_RPC),
    })
  );

  await page.route('**/rest/v1/government_question_list_items*', (route) => {
    const url = new URL(route.request().url());
    let filtered = [...rows];

    const answeredFilter = url.searchParams.get('answered_at');
    if (answeredFilter === 'not.is.null') {
      filtered = filtered.filter((r) => r.answered_at !== null);
    } else if (answeredFilter === 'is.null') {
      filtered = filtered.filter((r) => r.answered_at === null);
    }

    const deadlineFilter = url.searchParams.get('deadline_date');
    if (deadlineFilter?.startsWith('lt.')) {
      const asOf = deadlineFilter.slice(3);
      filtered = filtered.filter((r) => r.deadline_date < asOf);
    } else if (deadlineFilter?.startsWith('gte.')) {
      const asOf = deadlineFilter.slice(4);
      filtered = filtered.filter((r) => r.deadline_date >= asOf);
    }

    const entityFilter = url.searchParams.get('entity_name');
    if (entityFilter?.startsWith('eq.')) {
      const entity = entityFilter.slice(3);
      filtered = filtered.filter((r) => r.entity_name === entity);
    }

    const groupFilter = url.searchParams.get('author_groups');
    if (groupFilter?.startsWith('cs.{') && groupFilter.endsWith('}')) {
      const group = groupFilter.slice(4, -1).replace(/^"|"$/g, '');
      filtered = filtered.filter((r) => r.author_groups.includes(group));
    }

    for (const pattern of url.searchParams.getAll('search_text')) {
      if (pattern.startsWith('imatch.')) {
        const re = new RegExp(pattern.slice(7), 'i');
        filtered = filtered.filter((r) => re.test(r._searchText));
      }
    }

    const offset = Number.parseInt(url.searchParams.get('offset') ?? '0', 10) || 0;
    const limit = Number.parseInt(url.searchParams.get('limit') ?? '30', 10) || 30;
    const slice = filtered.slice(offset, offset + limit).map(({ _searchText, ...wire }) => wire);
    const rangeEnd = slice.length > 0 ? offset + slice.length - 1 : 0;

    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'content-range':
          slice.length > 0 ? `${offset}-${rangeEnd}/${filtered.length}` : `*/${filtered.length}`,
      },
      body: JSON.stringify(slice),
    });
  });
}

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`)
  ).toEqual([]);
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.describe('Perguntas ao Governo (/perguntas)', () => {
  test('shows summary by ministry, server-filtered paginated list, official links, counting rules, and zero API 4xx', async ({
    page,
  }) => {
    const apiErrors = trackApiErrors(page);
    await mockCommonRoutes(page);
    await mockQuestionsEndpoints(page);

    await page.goto('/perguntas');
    await expect(
      page.getByRole('heading', { name: 'Perguntas ao Governo', level: 1 })
    ).toBeVisible();

    // Data date resolved via sync_state.dataset (zero 400 errors)
    await expect(page.getByText('Data dos dados: 29 de dezembro de 2026').first()).toBeVisible();

    // Compact author summary ("e mais N")
    await expect(
      page.locator('p').filter({ hasText: /^Autores: João Silva e mais 8 \(IL\)$/ })
    ).toBeVisible();

    // An author the database matched to a deputy links to the page of that deputy
    await expect(page.locator('#lista-perguntas a[href="/deputado/dep-1"]')).toHaveText(
      'Ana Costa'
    );

    // Ministry summary table starts alphabetically
    const table = page.getByRole('table');
    const firstRowHeader = table.locator('tbody tr th').first();
    await expect(firstRowHeader).toHaveText('Ministra da Saúde');

    // Re-sorting by Respondidas changes order
    await table.getByRole('button', { name: 'Respondidas' }).click();
    await expect(table.locator('tbody tr th').first()).toHaveText('Ministra do Ambiente e Energia');

    // URL-synced state filter (applied server-side via PostgREST params)
    const listSection = page.locator('#lista-perguntas');
    await listSection.getByRole('button', { name: 'Prazo ultrapassado', exact: true }).click();
    await expect(page).toHaveURL(/estado=prazo-ultrapassado/);
    await expect(
      listSection.getByRole('heading', { name: 'Tempo de espera nas urgências de Évora' })
    ).toBeVisible();
    await expect(
      listSection.getByRole('heading', {
        name: 'Qualidade da água nas bacias hidrográficas do Sul',
      })
    ).toHaveCount(0);

    // Clear filters and test server-side accent-insensitive search without losing focus
    await listSection.getByRole('button', { name: 'Limpar filtros' }).click();
    const searchField = page.getByLabel('Pesquisar perguntas');
    await searchField.pressSequentially('evora', { delay: 60 });
    await expect(page).toHaveURL(/q=evora/);
    await expect(searchField).toBeFocused();
    await expect(
      listSection.getByRole('heading', { name: 'Tempo de espera nas urgências de Évora' })
    ).toBeVisible();

    // Official link and counting rules
    await expect(page.getByRole('link', { name: /Ver no parlamento\.pt/ }).first()).toHaveAttribute(
      'href',
      /DetalhePerguntaRequerimento\.aspx\?BID=/
    );
    await expect(page.getByRole('heading', { name: 'Como contamos' })).toBeVisible();

    expect(apiErrors).toEqual([]);
    await expectNoViolations(page);
  });

  test('paginates 30 items at a time with "Ver mais perguntas"', async ({ page }) => {
    const apiErrors = trackApiErrors(page);
    const thirtyFiveRows: MockListRow[] = Array.from({ length: 35 }, (_, i) => ({
      ...MOCK_LIST_ROWS[0],
      id: `addr-page-${i + 1}`,
      question_id: `q-page-${i + 1}`,
      external_id: String(300000 + i + 1),
      number: String(100 + i + 1),
      subject: `Pergunta paginada número ${i + 1}`,
      _searchText: `Pergunta paginada número ${i + 1} Ana Costa PS`,
    }));

    await mockCommonRoutes(page);
    await mockQuestionsEndpoints(page, thirtyFiveRows);

    await page.goto('/perguntas');
    const listSection = page.locator('#lista-perguntas');
    await expect(listSection.locator('article')).toHaveCount(30);
    await expect(listSection.getByRole('button', { name: 'Ver mais perguntas' })).toBeVisible();

    await listSection.getByRole('button', { name: 'Ver mais perguntas' }).click();
    await expect(listSection.locator('article')).toHaveCount(35);
    await expect(listSection.getByRole('button', { name: 'Ver mais perguntas' })).toHaveCount(0);

    expect(apiErrors).toEqual([]);
  });

  test('shows sem dados without crashing when database tables/RPC are missing', async ({
    page,
  }) => {
    await mockCommonRoutes(page);
    await page.route('**/rest/v1/rpc/get_government_questions_summary*', (route) =>
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'PGRST202',
          message: 'Could not find the function public.get_government_questions_summary',
        }),
      })
    );
    await page.route('**/rest/v1/government_question_list_items*', (route) =>
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'PGRST205',
          message:
            "Could not find the table 'public.government_question_list_items' in the schema cache",
        }),
      })
    );

    await page.goto('/perguntas');
    await expect(
      page.getByRole('heading', { name: 'Perguntas ao Governo', level: 1 })
    ).toBeVisible();
    await expect(page.getByText('Sem dados de perguntas ao Governo.')).toBeVisible();
    await expect(page.getByText('sem dados').first()).toBeVisible();

    await expectNoViolations(page);
  });

  test('renders Perguntas ao Governo block on a deputy page with zero API 4xx', async ({
    page,
  }) => {
    const apiErrors = trackApiErrors(page);
    await mockCommonRoutes(page);
    // This page also reads the biographical register; the mocked id is not a real uuid.
    await page.route(
      /\/rest\/v1\/(deputy_declared_profiles|deputy_declared_positions|deputy_parliamentary_organs)\b/,
      (route) => {
        const single = route.request().headers().accept?.includes('vnd.pgrst.object');
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { 'content-range': '*/0' },
          body: single ? 'null' : '[]',
        });
      }
    );
    await page.route('**/rest/v1/deputy_details*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'dep-1',
          external_id: '5001',
          name: 'Ana Maria Costa',
          short_name: 'Ana Costa',
          photo_url: null,
          is_active: true,
          mandate_start: '2025-06-03',
          mandate_end: null,
          legislature: 17,
          party_id: 'p-ps',
          party_acronym: 'PS',
          party_name: 'Partido Socialista',
          party_color: '#f06292',
          district_id: 'd-lisboa',
          district_name: 'Lisboa',
          district_slug: 'lisboa',
          proposal_count: 12,
          party_votes_favor: 40,
          party_votes_against: 10,
          party_votes_abstain: 5,
          party_total_votes: 55,
          attendance_rate: 95,
          meetings_attended: 38,
          meetings_total: 40,
          birth_date: null,
          profession: 'Jurista',
          education: null,
          bio_narrative: null,
          biography_id: 5001,
          biography_source_url: null,
          biography_scraped_at: null,
          last_synced_at: '2026-12-29T07:00:00Z',
          deputy_source_url: null,
          deputy_source_type: null,
          deputy_source_name: null,
        }),
      })
    );
    await page.route('**/rest/v1/deputy_roles*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    );
    await page.route('**/rest/v1/deputy_party_history*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    );
    await page.route('**/rest/v1/deputy_status_history*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    );
    await page.route('**/rest/v1/plenary_attendance*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    );
    await page.route('**/rest/v1/party_votes*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    );
    await page.route('**/rest/v1/initiatives*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    );
    await page.route('**/rest/v1/government_question_authors*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            question: {
              id: 'q-1',
              external_id: '187797',
              number: '50',
              legislature: 17,
              legislature_roman: 'XVII',
              session: 1,
              question_type: 'Pergunta',
              subject: 'Qualidade da água nas bacias hidrográficas do Sul',
              official_url:
                'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797',
              addressees: [
                {
                  id: 'addr-1',
                  question_id: 'q-1',
                  addressee_index: 0,
                  entity_name: 'Ministra do Ambiente e Energia',
                  sent_at: '2026-10-01',
                  is_extended: false,
                  extended_at: null,
                  extension_days: null,
                  is_returned: false,
                  is_withdrawn: false,
                  answered_at: '2026-10-29',
                },
              ],
            },
          },
        ]),
      })
    );

    await page.goto('/deputado/dep-1');
    await expect(page.getByRole('heading', { name: 'Ana Costa', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Perguntas ao Governo' })).toBeVisible();
    await expect(
      page.getByText('Qualidade da água nas bacias hidrográficas do Sul', { exact: true })
    ).toBeVisible();
    await expect(page.getByText('Respondida', { exact: true })).toBeVisible();

    expect(apiErrors).toEqual([]);
    await expectNoViolations(page);
  });

  test('fits a 390px phone screen at 200% text size in light and dark modes', async ({ page }) => {
    const apiErrors = trackApiErrors(page);
    await mockCommonRoutes(page);
    await mockQuestionsEndpoints(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/perguntas');
    await expect(
      page.getByRole('heading', { name: 'Perguntas ao Governo', level: 1 })
    ).toBeVisible();
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expectNoViolations(page);

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForTimeout(200);
    await expectNoViolations(page);
    expect(apiErrors).toEqual([]);
  });
});
