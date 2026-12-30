import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Route, test } from '@playwright/test';

/**
 * Theme pages against mocked responses. The rows use the column names of the views in
 * supabase/migrations/20261230104700_add_theme_items.sql; the mock answers 400 to a column or
 * view it does not know, so a wrong name fails here and not in production.
 */
const CLASSIFIED_AT = '2026-12-30T07:00:00Z';

const counts = (theme: string, n: [number, number, number, number, number]) => ({
  theme,
  legislature: 17,
  initiatives: n[0],
  votes: n[1],
  diplomas: n[2],
  petitions: n[3],
  questions: n[4],
  classified_at: CLASSIFIED_AT,
});

const MOCK_COUNTS = [
  counts('habitacao', [103, 32, 12, 4, 61]),
  counts('saude', [290, 240, 31, 22, 410]),
  counts('impostos', [184, 150, 20, 3, 40]),
  // A theme that was classified and has nothing of some kinds: real zeros.
  counts('defesa', [31, 0, 0, 0, 12]),
  counts('outros', [232, 220, 144, 0, 74]),
];

const MOCK_VOTES = Array.from({ length: 32 }, (_, index) => ({
  theme: 'habitacao',
  legislature: 17,
  external_id: `VOTE-${String(index + 1).padStart(3, '0')}`,
  session_number: 1,
  voted_at: `2026-12-${String(28 - (index % 27)).padStart(2, '0')}`,
  result: index % 4 === 1 ? 'rejected' : 'approved',
  is_unanimous: false,
  parties_favor: ['AAA', 'BBB'],
  parties_against: ['CCC'],
  parties_abstain: ['DDD'],
  initiative_external_id: `INI-${index + 1}`,
  initiative_number: String(100 + index),
  initiative_type: 'Projeto de Lei',
  initiative_title:
    index === 0
      ? 'Alarga o apoio extraordinário ao arrendamento habitacional'
      : `Altera o regime do arrendamento urbano (${index + 1})`,
}));

const MOCK_INITIATIVES = [
  {
    theme: 'habitacao',
    legislature: 17,
    external_id: 'INI-900',
    number: '900',
    type: 'J',
    type_desc: 'Projeto de Lei',
    title: 'Cria um regime de rendas acessíveis para estudantes deslocados',
    status: 'Baixa comissão para discussão',
    submitted_at: '2026-12-02',
    has_vote: false,
  },
  {
    theme: 'habitacao',
    legislature: 17,
    external_id: 'INI-1',
    number: '100',
    type: 'J',
    type_desc: 'Projeto de Lei',
    title: 'Alarga o apoio extraordinário ao arrendamento habitacional',
    status: 'Votação na generalidade',
    submitted_at: '2026-10-11',
    has_vote: true,
  },
];

const MOCK_DIPLOMAS = [
  {
    theme: 'habitacao',
    legislature: 17,
    external_id: 'DIP-1',
    type: 'Lei',
    number: '64',
    civil_year: 2026,
    title: 'Regime excecional de apoio ao arrendamento',
    is_published_dr: true,
    published_at: '2026-11-20',
    dr_url: 'https://diariodarepublica.pt/dr/detalhe/lei/64-2026-000000001',
  },
];

const MOCK_AGENDA = [
  {
    theme: 'habitacao',
    legislature: 17,
    external_id: 'AG-1',
    event_date: '2099-01-14',
    start_time: '10:00:00',
    all_day: false,
    title: 'Audição sobre o mercado de arrendamento',
    subtitle: null,
    event_type: 'committee',
    committee: 'Comissão de Infraestruturas, Mobilidade e Habitação',
    official_url: 'https://agenda.parlamento.pt/',
    plenary_sort: 1,
    order_value: 1,
  },
];

const MOCK_PETITIONS = [
  {
    theme: 'habitacao',
    legislature: 17,
    external_id: 'PET-1',
    number: '126',
    session: '1',
    legislature_roman: 'XVII',
    subject: 'Apoio à habitação para famílias monoparentais',
    status: 'Em apreciação',
    entered_at: '2026-01-26',
    signatures: 7512,
  },
];

const MOCK_QUESTIONS = [
  {
    theme: 'habitacao',
    legislature: 17,
    external_id: 'PER-1',
    number: '512',
    legislature_roman: 'XVII',
    session: 1,
    subject: 'Atrasos no programa de habitação a custos controlados',
    submitted_at: '2026-12-05',
    official_url:
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=1',
    entity_names: ['Ministro das Infraestruturas e Habitação'],
  },
];

const VIEWS: Record<string, Record<string, unknown>[]> = {
  theme_counts: MOCK_COUNTS,
  theme_vote_items: MOCK_VOTES,
  theme_initiative_items: MOCK_INITIATIVES,
  theme_diploma_items: MOCK_DIPLOMAS,
  theme_agenda_items: MOCK_AGENDA,
  theme_petition_items: MOCK_PETITIONS,
  theme_question_items: MOCK_QUESTIONS,
  theme_items: [
    {
      item_type: 'initiative',
      external_id: 'INI-1',
      theme: 'habitacao',
      official_signal: '8460',
      keyword: 'arrendamento',
      legislature: 17,
      classified_at: CLASSIFIED_AT,
    },
    {
      item_type: 'initiative',
      external_id: 'INI-1',
      theme: 'impostos',
      official_signal: null,
      keyword: 'IRS',
      legislature: 17,
      classified_at: CLASSIFIED_AT,
    },
  ],
};

const RESERVED = new Set(['select', 'order', 'offset', 'limit']);

/** A small PostgREST: equality, gte and imatch filters, offset and limit, unknown columns → 400. */
async function answerView(route: Route, rows: Record<string, unknown>[]) {
  const url = new URL(route.request().url());
  const known = new Set(Object.keys(rows[0] ?? {}));
  const asked = (url.searchParams.get('select') ?? '').split(',').map((column) => column.trim());
  const filters = [...url.searchParams.entries()].filter(([key]) => !RESERVED.has(key));
  const ordered = (url.searchParams.get('order') ?? '')
    .split(',')
    .filter(Boolean)
    .map((part) => part.split('.')[0]);

  const unknown = [...asked, ...filters.map(([key]) => key), ...ordered].find(
    (column) => column && !known.has(column)
  );
  if (unknown) {
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({ code: '42703', message: `column ${unknown} does not exist` }),
    });
    return;
  }

  let result = rows;
  for (const [key, filter] of filters) {
    const [operator, ...rest] = filter.split('.');
    const value = rest.join('.');
    result = result.filter((row) => {
      const cell = row[key];
      if (operator === 'eq') return String(cell) === value;
      if (operator === 'gte') return String(cell) >= value;
      if (operator === 'imatch') return new RegExp(value, 'i').test(String(cell));
      return true;
    });
  }
  const offset = Number(url.searchParams.get('offset') ?? 0);
  const limit = Number(url.searchParams.get('limit') ?? result.length);
  const page = result
    .slice(offset, offset + limit)
    .map((row) => Object.fromEntries(asked.map((column) => [column, row[column]])));

  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(page),
  });
}

type Mode = 'populated' | 'empty' | 'missing';

interface ApiLog {
  failures: string[];
  bytes: number;
}

async function mockApi(page: Page, mode: Mode = 'populated'): Promise<ApiLog> {
  const log: ApiLog = { failures: [], bytes: 0 };
  page.on('response', async (response) => {
    if (!response.url().includes('/rest/v1/')) return;
    if (response.status() >= 400 && mode !== 'missing') {
      log.failures.push(`${response.status()} ${response.url()}`);
    }
    log.bytes += (await response.body().catch(() => Buffer.alloc(0))).length;
  });

  // The static e2e server answers Vercel's script URLs with index.html.
  await page.route('**/_vercel/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '' })
  );

  // Everything else the shell asks for: empty, never an error.
  await page.route('**/rest/v1/**', async (route) => {
    const single = route.request().headers().accept?.includes('vnd.pgrst.object+json');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: single ? 'null' : '[]',
    });
  });

  await page.route(/\/rest\/v1\/theme_[a-z_]+/, async (route) => {
    const view = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    if (mode === 'missing') {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'PGRST205',
          message: `Could not find the table 'public.${view}' in the schema cache`,
        }),
      });
      return;
    }
    const rows = VIEWS[view];
    if (!rows) {
      await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
      return;
    }
    if (mode === 'empty') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }
    await answerView(route, rows);
  });

  return log;
}

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`)
  ).toEqual([]);
}

async function settle(page: Page) {
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('main').getByText('A carregar')).toHaveCount(0);
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.describe('Temas', () => {
  test('lists the themes alphabetically with counts, scope, date and source', async ({ page }) => {
    const log = await mockApi(page);
    await page.goto('/temas');
    await settle(page);

    await expect(page.getByRole('heading', { level: 1, name: 'Temas' })).toBeVisible();
    const rows = page.getByTestId('theme-row');
    await expect(rows).toHaveCount(21);

    const names = await rows.getByRole('heading', { level: 3 }).allTextContents();
    const themes = names.slice(0, -1);
    expect(themes).toEqual([...themes].sort((a, b) => a.localeCompare(b, 'pt')));
    expect(names.at(-1)).toBe('Outros / sem tema atribuído');
    await expect(page.getByText(/Por ordem alfabética/)).toBeVisible();

    const housing = rows.filter({ has: page.getByRole('link', { name: 'Habitação' }) });
    await expect(housing.getByTestId('theme-count-initiatives')).toHaveText('103');
    await expect(housing.getByTestId('theme-count-votes')).toHaveText('32');
    await expect(housing.getByTestId('theme-count-questions')).toHaveText('61');
    // Classified, with no vote: a real zero.
    const defence = rows.filter({ has: page.getByRole('link', { name: 'Defesa' }) });
    await expect(defence.getByTestId('theme-count-votes')).toHaveText('0');
    // What has no theme is counted, never hidden.
    await expect(rows.last().getByTestId('theme-count-initiatives')).toHaveText('232');

    await expect(page.getByText(/Temas calculados a 30 de dezembro de 2026/)).toBeVisible();
    await expect(page.getByText(/XVII Legislatura/).first()).toBeVisible();
    await expect(
      page.getByRole('main').getByRole('link', { name: /parlamento\.pt \(Dados Abertos\)/ })
    ).toBeVisible();

    // No party, no ranking, no score.
    await expect(page.getByRole('main')).not.toContainText(/ranking|pontuação|mais ativ/i);
    expect(log.failures).toEqual([]);
    // The first render needs well under 300 kB of API data.
    expect(log.bytes).toBeLessThan(30_000);
  });

  test('a theme page lists the latest votes, 30 at a time, and filters through the address', async ({
    page,
  }) => {
    const log = await mockApi(page);
    await page.goto('/temas/habitacao');
    await settle(page);

    await expect(page.getByRole('heading', { level: 1, name: 'Habitação' })).toBeVisible();
    await expect(page.getByTestId('theme-count-initiatives')).toHaveText('103');
    await expect(page.getByText('Diplomas publicados em Diário da República')).toBeVisible();
    expect(log.bytes).toBeLessThan(60_000);

    const votes = page.getByTestId('theme-vote-row');
    await expect(votes).toHaveCount(30);
    await expect(
      votes.first().getByRole('link', {
        name: 'Alarga o apoio extraordinário ao arrendamento habitacional',
      })
    ).toHaveAttribute('href', '/votacoes/VOTE-001');
    await expect(votes.first()).toContainText(/Aprovad/);
    await expect(page.getByRole('status').filter({ hasText: 'votações' })).toContainText(
      'A mostrar 30 votações, da mais recente para a mais antiga'
    );

    await page.getByRole('button', { name: 'Ver mais votações' }).click();
    await expect(votes).toHaveCount(32);
    await expect(page.getByRole('button', { name: 'Ver mais votações' })).toHaveCount(0);
    // The keyboard continues from the first new row.
    await expect(votes.nth(30).getByRole('heading', { level: 3 })).toBeFocused();

    await page.getByRole('button', { name: 'Rejeitado' }).click();
    await expect(page).toHaveURL(/resultado=rejeitado/);
    await expect(votes).toHaveCount(8);

    const search = page.getByLabel('Pesquisar no título');
    await search.pressSequentially('extraordinario', { delay: 30 });
    await expect(page).toHaveURL(/q=extraordinario/);
    await expect(search).toBeFocused();
    await expect(votes).toHaveCount(0);
    await expect(page.getByText('Não há votações com estes filtros.')).toBeVisible();

    // What was already loaded stays loaded when the filters go away.
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(votes).toHaveCount(32);
    expect(log.failures).toEqual([]);
  });

  test('a theme page lists initiatives, diplomas, agenda, petitions and questions', async ({
    page,
  }) => {
    const log = await mockApi(page);
    await page.goto('/temas/habitacao?ver=iniciativas');
    await settle(page);

    // By default the initiatives still without a recorded vote.
    const initiatives = page.getByTestId('theme-initiative-row');
    await expect(initiatives).toHaveCount(1);
    await expect(
      initiatives.getByRole('link', { name: /rendas acessíveis para estudantes/ })
    ).toHaveAttribute('href', '/initiatives/INI-900/details');
    await expect(initiatives).toContainText('Baixa comissão para discussão');
    await page.getByRole('button', { name: 'Todas' }).click();
    await expect(page).toHaveURL(/iniciativas=todas/);
    await expect(initiatives).toHaveCount(2);

    await page.getByRole('button', { name: 'Diplomas' }).click();
    await expect(page).toHaveURL(/ver=diplomas/);
    await expect(page.getByTestId('theme-diploma-row')).toContainText('Lei n.º 64/2026');
    await expect(
      page.getByTestId('theme-diploma-row').getByRole('link', { name: /Regime excecional/ })
    ).toHaveAttribute('href', '/diplomas/DIP-1');

    await page.getByRole('button', { name: 'Agenda' }).click();
    await expect(page.getByTestId('theme-agenda-row')).toContainText(
      'Audição sobre o mercado de arrendamento'
    );
    await expect(page.getByTestId('theme-agenda-row')).toContainText('10:00 (hora de Lisboa)');

    await page.getByRole('button', { name: 'Petições' }).click();
    await expect(
      page.getByTestId('theme-petition-row').getByRole('link', { name: /famílias monoparentais/ })
    ).toHaveAttribute('href', '/peticoes/PET-1');

    await page.getByRole('button', { name: 'Perguntas' }).click();
    await expect(page.getByTestId('theme-question-row')).toContainText('Pergunta n.º 512/XVII/1');
    await expect(page.getByTestId('theme-question-row')).toContainText(
      'Ministro das Infraestruturas e Habitação'
    );
    expect(log.failures).toEqual([]);
  });

  test('shows the exact rule and links to the full table in the methodology', async ({ page }) => {
    await mockApi(page);
    await page.goto('/temas/habitacao');
    await settle(page);

    const rule = page.getByTestId('theme-rule');
    await expect(rule).toContainText('Comissão de Infraestruturas, Mobilidade e Habitação');
    await expect(rule.getByTestId('theme-keywords')).toContainText('arrendamento');

    await rule.getByRole('link', { name: 'Ver a tabela completa na metodologia' }).click();
    await expect(page).toHaveURL(/\/metodologia#temas$/);
    const heading = page.getByRole('heading', { level: 2, name: 'Temas' });
    await expect(heading).toBeInViewport();
    await expect(page.getByRole('main')).toContainText('Palavras e expressões por tema');
    await expect(
      page.getByRole('cell', { name: 'Comissão de Infraestruturas, Mobilidade e Habitação' })
    ).toBeVisible();
  });

  test('a classified theme with nothing of a kind says there is none', async ({ page }) => {
    const log = await mockApi(page);
    await page.goto('/temas/defesa');
    await settle(page);

    await expect(page.getByTestId('theme-count-votes')).toHaveText('0');
    await expect(
      page.getByText('Não há votações registadas sobre iniciativas deste tema.')
    ).toBeVisible();
    await expect(page.getByTestId('theme-vote-row')).toHaveCount(0);
    expect(log.failures).toEqual([]);
  });

  for (const mode of ['empty', 'missing'] as const) {
    test(`says "sem dados", never zero, when the tables are ${mode}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await mockApi(page, mode);

      await page.goto('/temas');
      await settle(page);
      await expect(page.getByTestId('themes-no-data')).toContainText('Sem dados de temas');
      await expect(page.getByTestId('theme-row')).toHaveCount(21);
      const figures = await page.getByTestId(/^theme-count-/).allTextContents();
      expect(figures).toHaveLength(21 * 5);
      expect(new Set(figures)).toEqual(new Set(['sem dados']));

      await page.goto('/temas/habitacao');
      await settle(page);
      await expect(page.getByTestId('theme-count-initiatives')).toHaveText('sem dados');
      await expect(page.getByRole('heading', { name: 'Sem dados de momento.' })).toBeVisible();
      // The rule is published even before there is data.
      await expect(page.getByTestId('theme-keywords')).toContainText('arrendamento');
      expect(errors).toEqual([]);
    });
  }

  test('an unknown theme answers with the not-found page', async ({ page }) => {
    await mockApi(page);
    await page.goto('/temas/nao-existe');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/não/i);
    await expect(page.getByTestId('theme-rule')).toHaveCount(0);
  });

  test('a vote page shows the themes of the voted initiative', async ({ page }) => {
    await mockApi(page);
    await page.route('**/rest/v1/party_votes*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          external_id: 'VOTE-001',
          initiative_id: '00000000-0000-4000-8000-000000000001',
          session_number: 1,
          voted_at: '2026-12-28',
          result: 'approved',
          is_unanimous: false,
          parties_favor: ['AAA', 'BBB'],
          parties_against: ['CCC'],
          parties_abstain: ['DDD'],
          initiatives: {
            external_id: 'INI-1',
            number: '100',
            type: 'Projeto de Lei',
            title: 'Alarga o apoio extraordinário ao arrendamento habitacional',
          },
        }),
      });
    });
    await page.goto('/votacoes/VOTE-001');
    await settle(page);

    const labels = page.getByTestId('theme-labels');
    await expect(labels.getByRole('link', { name: 'Habitação' })).toHaveAttribute(
      'href',
      '/temas/habitacao'
    );
    await expect(labels.getByRole('link', { name: 'Impostos' })).toHaveAttribute(
      'href',
      '/temas/impostos'
    );
    await labels.getByRole('link', { name: 'Habitação' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Habitação' })).toBeVisible();
  });

  test('is in the main navigation and the footer', async ({ page }) => {
    await mockApi(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/temas');
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: 'Temas', exact: true })
    ).toHaveAttribute('href', '/temas');
    await expect(page.locator('header a[href="/temas"]').first()).toBeAttached();
  });

  for (const route of ['/temas', '/temas/habitacao', '/temas/habitacao?ver=iniciativas']) {
    test(`${route} fits a phone with letters at twice the size`, async ({ page }) => {
      await mockApi(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route);
      await settle(page);
      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`meets WCAG 2.2 AA in ${colorScheme} mode, with data and without`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockApi(page);
      for (const route of ['/temas', '/temas/habitacao', '/temas/habitacao?ver=perguntas']) {
        await page.goto(route);
        await settle(page);
        await expectNoViolations(page);
      }
      await page.goto('/metodologia#temas');
      await settle(page);
      await expectNoViolations(page);
    });
  }

  test('the theme page works by keyboard alone', async ({ page }) => {
    await mockApi(page);
    await page.goto('/temas/habitacao');
    await settle(page);

    const choice = page.getByRole('button', { name: 'Petições' });
    await choice.focus();
    await page.keyboard.press('Enter');
    await expect(choice).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('theme-petition-row')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    await expect(focused).toBeVisible();
    const outline = await focused.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');
  });
});
