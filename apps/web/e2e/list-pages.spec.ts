import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Route, test } from '@playwright/test';

/**
 * The six list pages share one pattern: cover, search and filters, the count sentence, the
 * list, and «Como contamos» at the end. These tests read every page against the same small
 * mocked database. Rows use the column names of supabase/migrations; a theme view answers
 * 400 to a column it does not have, so a wrong name in a theme query fails here.
 */
const SYNCED_AT = '2026-12-29T07:00:00Z';
const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

const INITIATIVES = [
  {
    id: 'ini-uuid-1',
    external_id: '900001',
    title: 'Cria um regime de rendas acessíveis para estudantes deslocados',
    number: '101',
    type: 'J',
    type_desc: 'Projeto de Lei',
    status: 'Baixa comissão para discussão',
    submitted_at: '2026-11-20',
    legislature: 17,
    source_url: null,
    has_vote: true,
  },
  {
    id: 'ini-uuid-2',
    external_id: '900002',
    title: 'Alarga o apoio extraordinário ao arrendamento habitacional',
    number: '102',
    type: 'J',
    type_desc: 'Projeto de Lei',
    status: 'Votação na generalidade',
    submitted_at: '2026-11-10',
    legislature: 17,
    source_url: null,
    has_vote: true,
  },
  {
    id: 'ini-uuid-3',
    external_id: '900003',
    title: 'Reforça os cuidados de saúde primários nas zonas de baixa densidade',
    number: '30',
    type: 'P',
    type_desc: 'Proposta de Lei',
    status: 'Entrada',
    submitted_at: '2026-10-05',
    legislature: 17,
    source_url: null,
    has_vote: false,
  },
];

const VOTES = INITIATIVES.map((initiative, index) => ({
  id: `vote-uuid-${index + 1}`,
  external_id: `VOTE-00${index + 1}`,
  initiative_id: initiative.id,
  session_number: 1,
  voted_at: `2026-12-1${index}`,
  created_at: `2026-12-1${index}T10:00:00Z`,
  result: index === 1 ? 'rejected' : 'approved',
  is_unanimous: false,
  parties_favor: ['AAA', 'BBB'],
  parties_against: ['CCC'],
  parties_abstain: ['DDD'],
  initiatives: {
    external_id: initiative.external_id,
    number: initiative.number,
    type: initiative.type_desc,
    title: initiative.title,
  },
}));

const DIPLOMAS = [
  ['700001', 'Lei', '40', 'Aprova o regime de rendas acessíveis', true],
  [
    '700002',
    'Resolução da Assembleia da República',
    '90',
    'Recomenda mais habitação pública',
    true,
  ],
  ['700003', 'Lei', '38', 'Altera o estatuto do Serviço Nacional de Saúde', false],
].map(([external_id, type, number, title, published], index) => ({
  external_id,
  type,
  type_code: null,
  number,
  civil_year: 2026,
  session: 1,
  legislature: 17,
  title,
  text_url: `https://example.org/texto-${external_id}.pdf`,
  is_published_dr: published,
  published_at: published ? `2026-12-0${index + 1}` : null,
  dr_number: published ? `${200 + index}` : null,
  dr_type: published ? 'Série I' : null,
  dr_url: published ? `https://example.org/dr-${external_id}` : null,
  dar_published_at: null,
  dar_number: null,
  dar_url: null,
  decree_external_id: null,
  decree_number: null,
  decree_year: null,
  activity_date: `2026-12-0${3 - index}`,
  superseded_by_external_id: null,
}));

const PETITIONS = [
  ['800001', '41', 'Pela construção de residências para estudantes', 'Em apreciação', 5200],
  ['800002', '37', 'Pelo controlo do valor das rendas', 'Concluída', 12800],
  ['800003', '22', 'Por mais médicos de família', 'Concluída', null],
].map(([external_id, number, subject, status, signatures], index) => ({
  id: `pet-uuid-${index + 1}`,
  external_id,
  number,
  session: '1',
  legislature: 17,
  legislature_roman: 'XVII',
  subject,
  status,
  entered_at: `2026-0${9 - index}-15`,
  signatures,
  initial_signatures: signatures,
  debate_at: null,
  archived_at: status === 'Concluída' ? `2026-1${index}-20` : null,
  updated_at: SYNCED_AT,
}));

const QUESTIONS = [
  [
    '600001',
    '70',
    'Atrasos nas obras de habitação pública',
    'Ministra da Habitação',
    'Deputada Exemplo',
    'AAA',
  ],
  ['600002', '55', 'Listas de espera para consulta', 'Ministra da Saúde', 'Deputado Modelo', 'BBB'],
].map(([external_id, number, subject, entity, author, group], index) => ({
  id: `addr-${index + 1}`,
  question_id: `q-uuid-${index + 1}`,
  external_id,
  number,
  legislature: 17,
  legislature_roman: 'XVII',
  session: 1,
  subject,
  submitted_at: `2026-11-0${index + 1}`,
  document_url: null,
  official_url: `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=${external_id}`,
  addressee_index: 0,
  entity_name: entity,
  sent_at: `2026-11-0${index + 2}`,
  is_extended: false,
  extended_at: null,
  extension_days: null,
  answered_at: index === 0 ? '2026-11-25' : null,
  answer_entity: index === 0 ? entity : null,
  answer_url: null,
  deadline_date: `2026-12-0${index + 2}`,
  first_author_name: author,
  first_author_group: group,
  author_count: 1,
  author_groups: [group],
  search_text: `${subject} ${number} ${entity} ${author} ${group}`,
}));

const QUESTIONS_SUMMARY = {
  totals: {
    sent: 2,
    answered: 1,
    awaiting: 0,
    overdue: 1,
    excludedWithdrawn: 0,
    excludedReturned: 0,
    excludedUnsent: 0,
    medianAnswerDays: 23,
  },
  byMinistry: QUESTIONS.map((question, index) => ({
    entityName: question.entity_name,
    sent: 1,
    answered: index === 0 ? 1 : 0,
    awaiting: 0,
    overdue: index === 0 ? 0 : 1,
    medianAnswerDays: index === 0 ? 23 : null,
  })),
  byGroup: [
    { group: 'AAA', questions: 1 },
    { group: 'BBB', questions: 1 },
  ],
  unattributedEntityCount: 0,
  latestRecordDate: '2026-12-29',
};

const DIPLOMAS_SUMMARY = {
  legislature: 17,
  total_canonical: 3,
  total_raw: 3,
  superseded_count: 0,
  published_dr_count: 2,
  not_published_dr_count: 1,
  deliberacoes_count: 0,
  by_type: [
    { type: 'Lei', count: 2, published_dr: 1 },
    { type: 'Resolução da Assembleia da República', count: 1, published_dr: 1 },
  ],
  available_years: [2026],
  median_days_vote_to_dr: 24,
  median_sample_count: 2,
  last_synced_at: SYNCED_AT,
};

const AGENDA = [
  ['1001', 'Plenário', 'plenary', null, '15:00:00', ['900001']],
  ['1002', 'Comissão de Saúde', 'committee', 'Comissão de Saúde', '10:00:00', []],
].map(([external_id, title, event_type, committee, start_time, initiatives]) => ({
  external_id: Number(external_id),
  event_date: day(2),
  end_date: null,
  start_time,
  end_time: null,
  all_day: false,
  post_plenary: false,
  title,
  subtitle: null,
  event_type,
  section: null,
  committee,
  location: null,
  meeting_number: null,
  official_url: 'https://agenda.parlamento.pt/',
  summary: 'Discussão de iniciativas sobre arrendamento.',
  summary_excerpt: 'Discussão de iniciativas sobre arrendamento.',
  has_more_summary: false,
  initiative_external_ids: initiatives,
  legislature: 'XVII',
  order_value: 1,
}));

/** Which items are of which theme: the first two of each kind are housing, the last is health. */
const themed = <T extends { external_id: string | number }>(rows: T[], keep: (keyof T)[]) =>
  rows.map((row, index) => ({
    theme: index < 2 ? 'habitacao' : 'saude',
    legislature: 17,
    ...Object.fromEntries(keep.map((column) => [column, row[column]])),
  }));

const themeItem = (item_type: string, external_id: string | number, theme: string) => ({
  item_type,
  external_id: String(external_id),
  theme,
  official_signal: null,
  keyword: 'exemplo',
  legislature: 17,
  classified_at: SYNCED_AT,
});

const TABLES: Record<string, Record<string, unknown>[]> = {
  parties: ['AAA', 'BBB', 'CCC', 'DDD'].map((acronym) => ({ acronym, color: '#555555' })),
  sync_state: [{ dataset: 'all', last_synced_at: SYNCED_AT, last_changed_at: SYNCED_AT }],
  legislature_config: [{ legislature_number: 17, legislature_roman: 'XVII', is_active: true }],
  initiatives: INITIATIVES.map((initiative) => ({
    ...initiative,
    party_votes: VOTES.filter(
      (vote) => vote.initiative_id === initiative.id && initiative.has_vote
    ),
  })),
  party_votes: VOTES,
  diplomas: DIPLOMAS,
  petitions: PETITIONS,
  government_question_list_items: QUESTIONS,
  government_question_authors: [
    { question_id: 'q-uuid-1', deputy_id: 'dep-uuid-1', author_name: 'Deputada Exemplo' },
  ],
  agenda_events: AGENDA,
  agenda_committees: [{ committee: 'Comissão de Saúde' }],
  theme_counts: ['habitacao', 'saude'].map((theme) => ({
    theme,
    legislature: 17,
    initiatives: 2,
    votes: 2,
    diplomas: 2,
    petitions: 2,
    questions: 1,
    classified_at: SYNCED_AT,
  })),
  theme_items: [
    ...INITIATIVES.map((row, i) =>
      themeItem('initiative', row.external_id, i < 2 ? 'habitacao' : 'saude')
    ),
    ...DIPLOMAS.map((row, i) =>
      themeItem('diploma', String(row.external_id), i < 2 ? 'habitacao' : 'saude')
    ),
    ...PETITIONS.map((row, i) =>
      themeItem('petition', String(row.external_id), i < 2 ? 'habitacao' : 'saude')
    ),
    ...QUESTIONS.map((row, i) =>
      themeItem('question', String(row.external_id), i < 1 ? 'habitacao' : 'saude')
    ),
    themeItem('agenda', 1001, 'habitacao'),
  ],
  theme_initiative_items: themed(INITIATIVES, [
    'external_id',
    'number',
    'type',
    'type_desc',
    'title',
    'status',
    'submitted_at',
    'has_vote',
  ]),
  theme_vote_items: themed(
    VOTES.map((vote) => ({
      ...vote,
      initiative_external_id: vote.initiatives.external_id,
      initiative_number: vote.initiatives.number,
      initiative_type: vote.initiatives.type,
      initiative_title: vote.initiatives.title,
    })),
    [
      'external_id',
      'session_number',
      'voted_at',
      'result',
      'is_unanimous',
      'parties_favor',
      'parties_against',
      'parties_abstain',
      'initiative_external_id',
      'initiative_number',
      'initiative_type',
      'initiative_title',
    ]
  ),
  theme_diploma_items: themed(
    DIPLOMAS as unknown as { external_id: string; [column: string]: unknown }[],
    [
      'external_id',
      'type',
      'number',
      'civil_year',
      'title',
      'is_published_dr',
      'published_at',
      'dr_url',
      'activity_date',
    ]
  ),
  theme_petition_items: themed(
    PETITIONS as unknown as { external_id: string; [column: string]: unknown }[],
    [
      'external_id',
      'number',
      'session',
      'legislature_roman',
      'subject',
      'status',
      'entered_at',
      'signatures',
    ]
  ),
};

const RPCS: Record<string, unknown> = {
  get_diplomas_summary: DIPLOMAS_SUMMARY,
  get_government_questions_summary: QUESTIONS_SUMMARY,
};

const RESERVED = new Set(['select', 'order', 'offset', 'limit', 'or', 'and']);

function passes(cell: unknown, filter: string): boolean {
  const [operator, ...rest] = filter.split('.');
  const value = rest.join('.');
  if (operator === 'eq') return String(cell) === value;
  if (operator === 'neq') return String(cell) !== value;
  if (operator === 'gte') return String(cell) >= value;
  if (operator === 'gt') return String(cell) > value;
  if (operator === 'lte') return String(cell) <= value;
  if (operator === 'lt') return String(cell) < value;
  if (operator === 'imatch') return new RegExp(value, 'i').test(String(cell ?? ''));
  if (operator === 'in') {
    const wanted = value
      .replace(/^\(|\)$/g, '')
      .split(',')
      .map((item) => item.replace(/^"|"$/g, ''));
    return wanted.includes(String(cell));
  }
  if (operator === 'cs') {
    const wanted = value.replace(/^\{|\}$/g, '').replace(/^"|"$/g, '');
    return Array.isArray(cell) && cell.includes(wanted);
  }
  return true;
}

/** A small PostgREST over the tables above. Theme views are strict about column names. */
async function answer(route: Route) {
  const request = route.request();
  const url = new URL(request.url());
  const name = url.pathname.split('/rest/v1/')[1] ?? '';
  const json = (body: unknown, headers: Record<string, string> = {}, status = 200) =>
    route.fulfill({
      status,
      contentType: 'application/json',
      headers: { 'access-control-expose-headers': 'content-range', ...headers },
      body: JSON.stringify(body),
    });

  if (name.startsWith('rpc/')) return json(RPCS[name.slice(4)] ?? null);
  const rows = TABLES[name];
  if (!rows) return json([], { 'content-range': '*/0' });

  const known = new Set(Object.keys(rows[0] ?? {}));
  const filters = [...url.searchParams.entries()].filter(([key]) => !RESERVED.has(key));
  const either = (url.searchParams.get('or') ?? '')
    .replace(/^\(|\)$/g, '')
    .split(/,(?![^{(]*[})])/)
    .filter(Boolean)
    .map((part) => {
      const [column, ...filter] = part.split('.');
      return [column, filter.join('.')] as const;
    });

  if (name.startsWith('theme_')) {
    const asked = (url.searchParams.get('select') ?? '').split(',').map((column) => column.trim());
    const ordered = (url.searchParams.get('order') ?? '')
      .split(',')
      .map((part) => part.split('.')[0]);
    const unknown = [
      ...asked,
      ...ordered,
      ...filters.map(([key]) => key),
      ...either.map(([key]) => key),
    ].find((column) => column && column !== '*' && !known.has(column));
    if (unknown)
      return json({ code: '42703', message: `column ${unknown} does not exist` }, {}, 400);
  }

  let result = rows.filter((row) =>
    filters.every(([key, filter]) => !known.has(key) || passes(row[key], filter))
  );
  if (either.length > 0) {
    result = result.filter((row) => either.some(([key, filter]) => passes(row[key], filter)));
  }
  const offset = Number(url.searchParams.get('offset') ?? 0);
  const limit = Number(url.searchParams.get('limit') ?? result.length);
  const slice = result.slice(offset, offset + limit);
  const range =
    slice.length > 0
      ? `${offset}-${offset + slice.length - 1}/${result.length}`
      : `*/${result.length}`;

  if (request.method() === 'HEAD') {
    return route.fulfill({ status: 200, headers: { 'content-range': range } });
  }
  const single = (request.headers().accept ?? '').includes('vnd.pgrst.object');
  return json(single ? (slice[0] ?? null) : slice, { 'content-range': range });
}

async function mockDatabase(page: Page) {
  await page.route('**/rest/v1/**', answer);
}

interface ListPage {
  path: string;
  title: string;
  /** Test id of a row. */
  row: string;
  rows: number;
  /** Title of a row whose theme is housing. */
  housing: string;
  /** Where the title of a row leads; left out when the site has no page for the item. */
  leadsTo?: RegExp;
  /** Id of the theme field, on the lists that filter by theme in the query. */
  themeField?: string;
  /** The only date is inside the sentence of the state («Publicado em … a 2 de dezembro»). */
  dateInState?: boolean;
}

const PAGES: ListPage[] = [
  {
    path: '/votacoes',
    title: 'Votações',
    row: 'article',
    rows: 3,
    housing: INITIATIVES[0].title,
    leadsTo: /\/votacoes\/VOTE-001$/,
    themeField: 'vote-theme',
  },
  {
    path: '/initiatives',
    title: 'Iniciativas',
    row: '[data-testid=initiative-row]',
    rows: 3,
    housing: INITIATIVES[0].title,
    leadsTo: /\/initiatives\/900001\/details$/,
    themeField: 'initiative-theme',
  },
  {
    path: '/diplomas',
    title: 'Diplomas aprovados',
    row: '[data-testid=diploma-row]',
    rows: 3,
    housing: DIPLOMAS[0].title as string,
    leadsTo: /\/diplomas\/700001$/,
    themeField: 'diploma-theme',
    dateInState: true,
  },
  {
    path: '/peticoes',
    title: 'Petições',
    row: '[data-testid=petition-row]',
    rows: 3,
    housing: PETITIONS[0].subject as string,
    leadsTo: /\/peticoes\/800001$/,
    themeField: 'petition-theme',
  },
  {
    path: '/perguntas',
    title: 'Perguntas ao Governo',
    row: '[data-testid=question-row]',
    rows: 2,
    housing: QUESTIONS[0].subject,
  },
  {
    path: '/agenda',
    title: 'Agenda',
    row: '[data-testid=agenda-row]',
    rows: 2,
    housing: 'Plenário',
  },
];

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`)
  ).toEqual([]);
}

const main = (page: Page) => page.getByRole('main');
const rowsOf = (page: Page, list: ListPage) =>
  list.row === 'article'
    ? main(page)
        .locator('article')
        .filter({ has: page.getByTestId('row-facts') })
    : main(page).locator(list.row);

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const list of PAGES) {
  test.describe(`list pattern on ${list.path}`, () => {
    test.beforeEach(async ({ page }) => {
      await mockDatabase(page);
    });

    test('has one order: filters, count, list, and «Como contamos» at the end', async ({
      page,
    }) => {
      await page.goto(list.path);
      await expect(rowsOf(page, list)).toHaveCount(list.rows);

      const tops = await page.evaluate((rowSelector) => {
        const top = (selector: string) =>
          document.querySelector(`main ${selector}`)?.getBoundingClientRect().top ?? null;
        return {
          title: top('h1'),
          filters: top('[data-testid=list-filters]'),
          search: top('[data-testid=list-filters] input[type=search]'),
          count: top('[data-testid=list-count]'),
          row: top(rowSelector),
          source: top('[data-testid=list-source]'),
        };
      }, list.row);

      for (const value of Object.values(tops)) expect(value).not.toBeNull();
      const order = [tops.title, tops.filters, tops.count, tops.row, tops.source] as number[];
      expect(order).toEqual([...order].sort((a, b) => a - b));
      // The search field is the first thing among the filters.
      expect((tops.search as number) - (tops.filters as number)).toBeLessThan(40);

      await expect(main(page).getByRole('heading', { name: 'Como contamos' })).toBeVisible();
      await expect(
        main(page).getByTestId('list-count').getByRole('status').first()
      ).not.toBeEmpty();
    });

    test('writes each row the same way: title, then date, type and state, then themes', async ({
      page,
    }) => {
      await page.goto(list.path);
      const row = rowsOf(page, list).filter({ hasText: list.housing }).first();
      await expect(row).toBeVisible();

      const heading = row.getByRole('heading').first();
      await expect(heading).toContainText(list.housing);

      const facts = await row
        .getByTestId('row-facts')
        .locator('[data-fact]')
        .evaluateAll((items) => items.map((item) => item.getAttribute('data-fact')));
      expect(facts.length).toBeGreaterThan(0);
      expect(facts).toEqual(['date', 'kind', 'state'].filter((fact) => facts.includes(fact)));
      expect(facts[0]).toBe(list.dateInState ? 'kind' : 'date');

      const themes = row.getByTestId('row-themes');
      await expect(themes).toContainText('Tema: Habitação');
      await expect(themes.getByRole('link')).toHaveAttribute('href', '/temas/habitacao');

      if (list.leadsTo) {
        await expect(heading.getByRole('link')).toHaveAttribute('href', list.leadsTo);
      } else {
        // No page of its own on the site: the title is text and the official link is in the row.
        await expect(heading.getByRole('link')).toHaveCount(0);
        await expect(row.getByRole('link', { name: /parlamento\.pt/ })).toBeVisible();
      }
    });

    if (list.themeField) {
      test('filters by theme in the query and keeps the theme in the address', async ({ page }) => {
        await page.goto(list.path);
        await expect(rowsOf(page, list)).toHaveCount(list.rows);

        const theme = page.locator(`#${list.themeField}`);
        await expect(page.getByLabel('Tema', { exact: true })).toHaveId(list.themeField as string);
        await theme.selectOption('saude');
        await expect(page).toHaveURL(/[?&]tema=saude/);
        await expect(rowsOf(page, list)).toHaveCount(1);

        await page.reload();
        await expect(theme).toHaveValue('saude');
        await expect(rowsOf(page, list)).toHaveCount(1);
        await expect(rowsOf(page, list).first().getByTestId('row-themes')).toContainText('Saúde');

        await page.getByRole('button', { name: 'Limpar filtros' }).click();
        await expect(page).not.toHaveURL(/tema=/);
        await expect(rowsOf(page, list)).toHaveCount(list.rows);
      });

      test('opens a shared link with a theme, and ignores a theme the site does not know', async ({
        page,
      }) => {
        await page.goto(`${list.path}?tema=habitacao`);
        await expect(rowsOf(page, list)).toHaveCount(2);

        await page.goto(`${list.path}?tema=not-a-theme`);
        await expect(rowsOf(page, list)).toHaveCount(list.rows);
      });
    } else {
      test('has no theme filter, because its theme view cannot filter this list', async ({
        page,
      }) => {
        await page.goto(list.path);
        await expect(rowsOf(page, list)).toHaveCount(list.rows);
        await expect(page.getByLabel('Tema', { exact: true })).toHaveCount(0);
      });
    }

    for (const colorScheme of ['light', 'dark'] as const) {
      test(`meets WCAG 2.2 AA in ${colorScheme} mode`, async ({ page }) => {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await page.goto(list.path);
        await expect(rowsOf(page, list)).toHaveCount(list.rows);
        await expectNoViolations(page);
      });
    }

    test('fits a phone with letters at twice the size', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(list.path);
      await expect(rowsOf(page, list)).toHaveCount(list.rows);
      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test('is reached by keyboard: search, then filters, then the list', async ({ page }) => {
      await page.goto(list.path);
      await expect(rowsOf(page, list)).toHaveCount(list.rows);

      const search = main(page).getByTestId('list-filters').getByRole('searchbox');
      await search.focus();
      await expect(search).toBeFocused();
      await page.keyboard.press('Tab');
      const next = await page.evaluate(() => ({
        inFilters: Boolean(document.activeElement?.closest('[data-testid=list-filters]')),
        outline: getComputedStyle(document.activeElement as Element).outlineStyle,
      }));
      expect(next.inFilters).toBe(true);
      expect(next.outline).not.toBe('none');
    });
  });
}

test.describe('links across lists', () => {
  test.beforeEach(async ({ page }) => {
    await mockDatabase(page);
  });

  test('a question links its author, the party, and filters by the entity asked', async ({
    page,
  }) => {
    await page.goto('/perguntas');
    const row = main(page).getByTestId('question-row').filter({ hasText: QUESTIONS[0].subject });

    await expect(row.getByRole('link', { name: 'Deputada Exemplo' })).toHaveAttribute(
      'href',
      '/deputado/dep-uuid-1'
    );
    await expect(row.getByRole('link', { name: 'AAA', exact: true })).toHaveAttribute(
      'href',
      '/partidos/aaa'
    );

    // An author the official file did not match to a deputy stays as text.
    const other = main(page).getByTestId('question-row').filter({ hasText: QUESTIONS[1].subject });
    await expect(other).toContainText('Deputado Modelo');
    await expect(other.getByRole('link', { name: 'Deputado Modelo' })).toHaveCount(0);

    await row.getByRole('button', { name: /Ministra da Habitação/ }).click();
    await expect(page).toHaveURL(/entidade=Ministra\+da\+Habita/);
    await expect(main(page).getByTestId('question-row')).toHaveCount(1);
    await expect(page.locator('#question-entity')).toHaveValue('Ministra da Habitação');
  });

  test('an agenda event links the initiatives it mentions', async ({ page }) => {
    await page.goto('/agenda');
    const row = main(page).getByTestId('agenda-row').filter({ hasText: '15:00' });
    await expect(
      row.getByRole('link', { name: /Projeto de Lei n\.º 101|J n\.º 101/ })
    ).toHaveAttribute('href', '/initiatives/900001/details');
  });
});

test.describe('page height on a phone', () => {
  // Reported, not asserted: the number depends on the mocked rows above. Run this group on
  // two versions of the site to compare them.
  for (const list of PAGES) {
    test(`${list.path} at 390 px`, async ({ page }) => {
      await mockDatabase(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(list.path);
      await expect(main(page).getByText(list.housing).first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(300);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const firstRow = await page.evaluate((title) => {
        const headings = [...document.querySelectorAll('main h2, main h3')];
        const hit = headings.find((heading) => heading.textContent?.includes(title));
        return hit ? Math.round(hit.getBoundingClientRect().top + scrollY) : null;
      }, list.housing);
      test.info().annotations.push({
        type: 'height',
        description: `${list.path}: ${height} px, first row at ${firstRow} px`,
      });
      console.log(`HEIGHT ${list.path} page=${height} firstRow=${firstRow}`);
      expect(height).toBeGreaterThan(844);
    });
  }
});
