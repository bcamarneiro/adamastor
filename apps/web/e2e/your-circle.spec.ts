import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

/**
 * "O teu círculo" on the landing page, against mocked responses shaped like the tables
 * and views in `supabase/migrations`. Every name here is made up.
 */
const CIRCLE_NAMES = [
  'Aveiro',
  'Açores',
  'Beja',
  'Braga',
  'Bragança',
  'Castelo Branco',
  'Coimbra',
  'Europa',
  'Évora',
  'Faro',
  'Fora da Europa',
  'Guarda',
  'Leiria',
  'Lisboa',
  'Madeira',
  'Portalegre',
  'Porto',
  'Santarém',
  'Setúbal',
  'Viana do Castelo',
  'Vila Real',
  'Viseu',
];
const SEATS: Record<string, number> = { Lisboa: 48, Porto: 40, Europa: 2, 'Fora da Europa': 2 };

const slugOf = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-');
const idOf = (name: string) =>
  `00000000-0000-4111-8000-${String(CIRCLE_NAMES.indexOf(name)).padStart(12, '0')}`;
const seatsOf = (name: string) => SEATS[name] ?? 6;

const POSTCODES: Record<string, string> = { '4000': 'Porto', '1000': 'Lisboa', '4620': 'Braga' };
const PARTIES = [
  { acronym: 'AAA', color: '#1f5fa8' },
  { acronym: 'BBB', color: '#7a3b8f' },
  { acronym: 'CCC', color: '#5c594f' },
];
const FIRST_NAMES = ['Álvaro', 'Beatriz', 'Carla', 'Duarte', 'Érica', 'Filipe', 'Zélia', 'Hugo'];

/** The active deputies of one circle, as `deputy_details` gives them, in no useful order. */
function deputiesOf(circle: string) {
  return Array.from({ length: seatsOf(circle) }, (_, index) => {
    const party = PARTIES[index % PARTIES.length];
    const first = FIRST_NAMES[(index * 5) % FIRST_NAMES.length];
    return {
      id: `10000000-0000-4111-8000-${String(CIRCLE_NAMES.indexOf(circle) * 100 + index).padStart(12, '0')}`,
      name: `${first} Exemplo de Teste Número ${index + 1}`,
      short_name: `${first} Exemplo ${index + 1}`,
      photo_url: null,
      party_id: `20000000-0000-4111-8000-00000000000${index % PARTIES.length}`,
      party_acronym: party.acronym,
      party_color: party.color,
      district_id: idOf(circle),
      district_name: circle,
      proposal_count: index,
      attendance_rate: 90,
      meetings_total: 40,
    };
  }).reverse();
}

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

function buildVotes(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    external_id: `E2E-CIRCLE-${index + 1}`,
    initiative_id: `30000000-0000-4111-8000-${String(index).padStart(12, '0')}`,
    session_number: 1,
    voted_at: daysAgo(1 + (index % 5)),
    result: index % 2 === 0 ? 'approved' : 'rejected',
    is_unanimous: false,
    parties_favor: ['AAA'],
    parties_against: ['BBB'],
    parties_abstain: ['CCC'],
    initiatives: {
      external_id: String(900000 + index),
      number: String(index + 1),
      type: 'Projeto de Lei',
      title: `Proposta de teste n.º ${index + 1} sobre um assunto de exemplo com um título comprido`,
    },
  }));
}

interface MockOptions {
  /** How many votes the last seven days hold. */
  votes?: number;
  lookup?: 'ok' | 'fails';
  deputies?: 'ok' | 'fails' | 'none';
  /** The agenda has events, none of them a plenary this week. */
  agenda?: boolean;
}

/** Everything the page asked the database, with what it sent. */
interface Asked {
  url: string;
  body: string;
  bytes: number;
}

async function mockBackend(page: Page, options: MockOptions = {}): Promise<Asked[]> {
  const asked: Asked[] = [];
  const votes = buildVotes(options.votes ?? 8);

  // The static e2e server answers Vercel's script addresses with index.html.
  await page.route('**/_vercel/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '' })
  );

  await page.route('**/rest/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const table = url.pathname.split('/rest/v1/')[1];
    const single = (request.headers().accept ?? '').includes('vnd.pgrst.object');
    const entry: Asked = { url: request.url(), body: request.postData() ?? '', bytes: 0 };
    asked.push(entry);

    const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => {
      const text = JSON.stringify(body);
      entry.bytes = text.length;
      return route.fulfill({
        status,
        contentType: 'application/json',
        headers: {
          'access-control-allow-origin': '*',
          'access-control-expose-headers': 'content-range',
          ...headers,
        },
        body: text,
      });
    };

    if (table === 'rpc/find_district_by_postal') {
      if (options.lookup === 'fails') return json({ message: 'simulated failure' }, 500);
      const { postal_code: code } = JSON.parse(entry.body) as { postal_code: string };
      const circle = POSTCODES[code];
      return json(circle ? idOf(circle) : null);
    }

    if (table === 'districts') {
      const byId = url.searchParams.get('id')?.replace('eq.', '');
      const byName = url.searchParams.get('name')?.replace('eq.', '');
      const name = CIRCLE_NAMES.find((item) => idOf(item) === byId || item === byName);
      const row = name && {
        id: idOf(name),
        name,
        slug: slugOf(name),
        postal_prefixes: [],
        deputy_count: seatsOf(name),
      };
      return json(single ? (row ?? null) : row ? [row] : []);
    }

    if (table === 'district_stats') {
      return json(
        CIRCLE_NAMES.map((name) => ({
          id: idOf(name),
          name,
          seat_count: seatsOf(name),
          active_deputies: seatsOf(name),
        }))
      );
    }

    if (table === 'deputy_details') {
      const districtId = url.searchParams.get('district_id')?.replace('eq.', '');
      if (!districtId) {
        // The landing page's directory: four columns of every active deputy.
        return json(
          CIRCLE_NAMES.flatMap((name) =>
            deputiesOf(name).map((deputy) => ({
              district_id: deputy.district_id,
              proposal_count: deputy.proposal_count,
              attendance_rate: deputy.attendance_rate,
              meetings_total: deputy.meetings_total,
            }))
          )
        );
      }
      if (options.deputies === 'fails') return json({ message: 'simulated failure' }, 500);
      if (options.deputies === 'none') return json([]);
      const circle = CIRCLE_NAMES.find((name) => idOf(name) === districtId);
      return json(circle ? deputiesOf(circle) : []);
    }

    if (table === 'party_votes') {
      const from = url.searchParams.get('voted_at')?.replace('gte.', '');
      const limit = Number(url.searchParams.get('limit') ?? votes.length);
      const held = votes
        .filter((vote) => !from || vote.voted_at >= from)
        .sort((a, b) => b.voted_at.localeCompare(a.voted_at));
      const sent = held.slice(0, limit);
      return json(sent, 200, {
        'content-range': held.length ? `0-${sent.length - 1}/${held.length}` : '*/0',
      });
    }

    if (table === 'sync_state') {
      const row = {
        dataset: 'votes',
        last_synced_at: new Date().toISOString(),
        last_changed_at: new Date().toISOString(),
      };
      return json(single ? row : [row]);
    }

    if (table === 'agenda_events') {
      if (request.method() === 'HEAD') {
        entry.bytes = 0;
        return route.fulfill({
          status: 200,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-expose-headers': 'content-range',
            'content-range': options.agenda ? '*/3' : '*/0',
          },
          body: '',
        });
      }
      return json([]);
    }

    return json(single ? null : []);
  });

  return asked;
}

const STORAGE_KEY = 'dolho:distrito';
const finder = (page: Page) => page.getByRole('region', { name: 'O teu círculo' });
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
const mainHeadings = (page: Page) =>
  page.getByRole('main').getByRole('heading', { level: 2 }).allInnerTexts();

async function remembered(page: Page, slug: string, name: string) {
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem('e2e-seeded')) {
        localStorage.setItem(key, value);
        sessionStorage.setItem('e2e-seeded', '1');
      }
    },
    [STORAGE_KEY, JSON.stringify({ slug, name })]
  );
}

test.describe('O teu círculo', () => {
  test('the agenda of the week comes with the circle, before the directory', async ({ page }) => {
    await remembered(page, 'porto', 'Porto');
    await mockBackend(page, { agenda: true });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Esta semana no Parlamento' })).toBeVisible();
    expect((await mainHeadings(page)).slice(0, 5)).toEqual([
      'O teu círculo',
      'Eleitos por Porto',
      'Votado nos últimos 7 dias',
      'Esta semana no Parlamento',
      'Círculos eleitorais',
    ]);
    await expect(page.getByRole('link', { name: 'Ver toda a agenda' })).toHaveAttribute(
      'href',
      '/agenda'
    );
    await expect(page.getByRole('heading', { name: 'Esta semana no Parlamento' })).toHaveCount(1);
  });

  test('a first visit asks for the circle and forces nobody', async ({ page }) => {
    const asked = await mockBackend(page);
    await page.goto('/');

    await expect(finder(page).getByLabel('O teu código postal')).toBeVisible();
    await expect(finder(page).getByLabel('Ou escolhe o círculo na lista')).toBeVisible();
    await expect(finder(page).getByRole('button', { name: 'Usar sem escolher' })).toBeVisible();
    await expect(finder(page)).toContainText('a escolha fica guardada apenas neste navegador');
    // The directory is there without answering anything.
    await expect(page.getByRole('heading', { name: 'Círculos eleitorais' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Eleitos por/ })).toHaveCount(0);
    await page.waitForLoadState('networkidle');
    expect(asked.some((request) => request.url.includes('party_votes'))).toBe(false);
    expect(await stored(page)).toBeNull();
  });

  test('a postcode answers with the deputies, the votes of the week and the agenda', async ({
    page,
  }) => {
    const asked = await mockBackend(page, { votes: 8 });
    const everything: string[] = [];
    page.on('request', (request) =>
      everything.push(`${request.url()} ${request.postData() ?? ''}`)
    );
    await page.goto('/');

    await finder(page).getByLabel('O teu código postal').fill('4000123');
    await expect(finder(page).getByLabel('O teu código postal')).toHaveValue('4000-123');
    await finder(page).getByRole('button', { name: 'Ver' }).click();

    await expect(finder(page).locator('strong')).toHaveText('Porto');
    await expect(finder(page).getByRole('heading', { name: 'O teu círculo' })).toBeFocused();
    await expect(page).toHaveURL(/\/$/);

    // The circle's block comes first, before the directory.
    const deputies = page.locator('section').filter({ hasText: 'Eleitos por Porto' });
    await expect(deputies.getByRole('listitem')).toHaveCount(5);
    const headings = await mainHeadings(page);
    expect(headings.slice(0, 3)).toEqual([
      'O teu círculo',
      'Eleitos por Porto',
      'Votado nos últimos 7 dias',
    ]);
    expect(headings.indexOf('Eleitos por Porto')).toBeLessThan(
      headings.indexOf('Círculos eleitorais')
    );

    // Alphabetical, accents in their place, as on the circle's own page.
    const names = await deputies.getByRole('listitem').allInnerTexts();
    expect(names.map((name) => name.split('\n')[0])).toEqual(
      [...names.map((name) => name.split('\n')[0])].sort((a, b) => a.localeCompare(b, 'pt'))
    );
    expect(names[0]).toMatch(/^Álvaro/);
    await expect(deputies).toContainText(
      'Os primeiros 5 de 40 deputados em funções, por ordem alfabética.'
    );
    await expect(
      deputies.getByRole('link', { name: 'Ver os 40 eleitos por Porto' })
    ).toHaveAttribute('href', '/distrito/porto');
    await expect(deputies.getByRole('listitem').first().getByRole('link')).toHaveAttribute(
      'href',
      /^\/deputado\//
    );
    await expect(deputies.getByRole('listitem').first()).toContainText(/AAA|BBB|CCC/);

    const votes = page.locator('section').filter({ hasText: 'Votado nos últimos 7 dias' });
    await expect(votes.getByRole('heading', { level: 3 })).toHaveCount(5);
    await expect(votes).toContainText('Aqui estão as 5 mais recentes de 8.');
    await expect(votes).toContainText('por grupo parlamentar, não por deputado nem por círculo');
    await expect(votes.getByText(/^(Aprovado|Rejeitado)$/)).toHaveCount(5);
    await expect(votes.getByRole('link', { name: 'Ver todas as votações' })).toHaveAttribute(
      'href',
      '/votacoes'
    );

    // Only the first four digits left the browser, once, and to the database alone.
    await page.waitForLoadState('networkidle');
    expect(everything.filter((sent) => /4000-?123|000123/.test(sent))).toEqual([]);
    const withCode = asked.filter((request) => `${request.url} ${request.body}`.includes('4000'));
    expect(withCode.map((request) => new URL(request.url).pathname)).toEqual([
      '/rest/v1/rpc/find_district_by_postal',
    ]);
    expect(withCode[0].body).toBe('{"postal_code":"4000"}');
    expect(await stored(page)).toBe('{"slug":"porto","name":"Porto"}');
  });

  test('the list reaches the emigration circles without any postcode', async ({ page }) => {
    const asked = await mockBackend(page);
    await page.goto('/');

    const list = finder(page).getByLabel('Ou escolhe o círculo na lista');
    await expect(list.getByRole('option')).toHaveCount(CIRCLE_NAMES.length + 1);
    await list.selectOption({ label: 'Fora da Europa' });
    await finder(page).getByRole('button', { name: 'Escolher', exact: true }).click();

    await expect(finder(page).locator('strong')).toHaveText('Fora da Europa');
    const deputies = page.locator('section').filter({ hasText: 'Eleitos por Fora da Europa' });
    await expect(deputies.getByRole('listitem')).toHaveCount(2);
    await expect(deputies).toContainText('2 deputados em funções, por ordem alfabética.');
    await expect(page).toHaveURL(/\/$/);
    expect(asked.some((request) => request.url.includes('find_district_by_postal'))).toBe(false);
    expect(await stored(page)).toBe('{"slug":"fora-da-europa","name":"Fora da Europa"}');

    await list.waitFor({ state: 'detached' });
    await finder(page).getByRole('button', { name: 'Mudar de círculo' }).click();
    await expect(finder(page).getByLabel('O teu código postal')).toBeFocused();
    await finder(page)
      .getByLabel('Ou escolhe o círculo na lista')
      .selectOption({ label: 'Europa' });
    await finder(page).getByRole('button', { name: 'Escolher', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Eleitos por Europa' })).toBeVisible();
  });

  test('the whole block works from the keyboard', async ({ page }) => {
    await mockBackend(page);
    await page.goto('/');
    const field = finder(page).getByLabel('O teu código postal');
    await field.focus();
    await page.keyboard.type('1000');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Eleitos por Lisboa' })).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(
      finder(page).getByRole('link', { name: 'Ver os deputados eleitos' })
    ).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(finder(page).getByRole('button', { name: 'Esquecer' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(field).toBeVisible();
    await expect(finder(page).getByRole('status')).toHaveText(
      'Escolha esquecida: já não há nada guardado neste navegador.'
    );
  });

  test('a returning reader is greeted with the circle first, and can forget it', async ({
    page,
  }) => {
    const asked = await mockBackend(page);
    await remembered(page, 'lisboa', 'Lisboa');
    await page.goto('/');

    await expect(finder(page).locator('strong')).toHaveText('Lisboa');
    await expect(finder(page).getByLabel('O teu código postal')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Eleitos por Lisboa' })).toBeVisible();
    await expect(page.getByText('Os primeiros 5 de 48 deputados em funções')).toBeVisible();
    expect((await mainHeadings(page)).slice(0, 2)).toEqual(['O teu círculo', 'Eleitos por Lisboa']);
    await expect(finder(page).getByRole('button', { name: 'Mudar de círculo' })).toBeVisible();

    // The circle is never in the address, and no lookup is repeated.
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/\/$/);
    expect(asked.some((request) => request.url.includes('find_district_by_postal'))).toBe(false);

    await finder(page).getByRole('button', { name: 'Esquecer' }).click();
    await expect(finder(page).getByLabel('O teu código postal')).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Eleitos por/ })).toHaveCount(0);
    expect(await stored(page)).toBeNull();

    await page.reload();
    await expect(finder(page).getByLabel('O teu código postal')).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Eleitos por/ })).toHaveCount(0);
  });

  test('"usar sem escolher" is remembered and shows the Parliament without a circle', async ({
    page,
  }) => {
    await mockBackend(page);
    await page.goto('/');
    await finder(page).getByRole('button', { name: 'Usar sem escolher' }).click();

    await expect(finder(page)).toContainText('Estás a usar o site sem escolher um círculo.');
    await expect(page.getByRole('heading', { name: 'Votado nos últimos 7 dias' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Eleitos por/ })).toHaveCount(0);

    await page.reload();
    await expect(finder(page)).toContainText('Estás a usar o site sem escolher um círculo.');
    await finder(page).getByRole('button', { name: 'Escolher um círculo' }).click();
    await expect(finder(page).getByLabel('O teu código postal')).toBeFocused();
  });

  test('a postcode with no circle says so, and nothing is stored', async ({ page }) => {
    await mockBackend(page);
    await page.goto('/');
    await finder(page).getByLabel('O teu código postal').fill('0000');
    await finder(page).getByRole('button', { name: 'Ver' }).click();

    await expect(page.getByRole('alert')).toHaveText(
      'Distrito não encontrado para este código postal. Também podes escolher o círculo na lista.'
    );
    await expect(page.getByRole('heading', { name: /^Eleitos por/ })).toHaveCount(0);
    expect(await stored(page)).toBeNull();
  });

  test('a lookup that fails says so, and the list still works', async ({ page }) => {
    await mockBackend(page, { lookup: 'fails' });
    await page.goto('/');
    await finder(page).getByLabel('O teu código postal').fill('4000');
    await finder(page).getByRole('button', { name: 'Ver' }).click();

    await expect(page.getByRole('alert')).toContainText('Erro ao procurar círculo');
    expect(await stored(page)).toBeNull();

    await finder(page).getByLabel('Ou escolhe o círculo na lista').selectOption({ label: 'Porto' });
    await finder(page).getByRole('button', { name: 'Escolher', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Eleitos por Porto' })).toBeVisible();
  });

  test('a week without votes is said in words, never as a zero', async ({ page }) => {
    await mockBackend(page, { votes: 0 });
    await remembered(page, 'porto', 'Porto');
    await page.goto('/');

    const votes = page.locator('section').filter({ hasText: 'Votado nos últimos 7 dias' });
    await expect(votes).toContainText('Sem votações registadas neste período.');
    await expect(votes).toContainText('Os dados foram atualizados a');
    await expect(votes.getByRole('heading', { level: 3 })).toHaveCount(0);
    expect(await votes.innerText()).not.toMatch(/\b0 vota/);
  });

  test('deputies that cannot be loaded, or are missing, are not shown as none', async ({
    page,
  }) => {
    await mockBackend(page, { deputies: 'fails' });
    await remembered(page, 'porto', 'Porto');
    await page.goto('/');
    const deputies = page.locator('section').filter({ hasText: 'Eleitos por Porto' });
    await expect(deputies.getByRole('alert')).toContainText(
      'Não foi possível carregar os deputados deste círculo.',
      { timeout: 15_000 }
    );
    // The rest of the page is still there.
    await expect(page.getByRole('heading', { name: 'Votado nos últimos 7 dias' })).toBeVisible();

    await page.unroute('**/rest/v1/**');
    await mockBackend(page, { deputies: 'none' });
    await page.reload();
    await expect(deputies).toContainText('Sem dados: não há deputados em funções registados');
  });

  test('with storage refused, the choice lasts while the site is open', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      const refuse = () => {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      };
      Object.defineProperty(window, 'localStorage', { get: refuse });
      Object.defineProperty(window, 'sessionStorage', { get: refuse });
    });
    await mockBackend(page);
    await page.goto('/');

    await finder(page).getByLabel('O teu código postal').fill('4000');
    await finder(page).getByRole('button', { name: 'Ver' }).click();
    await expect(page.getByRole('heading', { name: 'Eleitos por Porto' })).toBeVisible();
    await expect(finder(page)).toContainText('O teu navegador não deixou guardar a escolha');

    // Another page of the site and back: still there, held in memory.
    await page.getByRole('link', { name: 'Ver os 40 eleitos por Porto' }).click();
    await expect(page).toHaveURL(/\/distrito\/porto$/);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Eleitos por Porto' })).toBeVisible();

    await finder(page).getByRole('button', { name: 'Esquecer' }).click();
    await expect(finder(page).getByLabel('O teu código postal')).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Eleitos por/ })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('fits a 390 px phone with letters at twice the size, in every state', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockBackend(page);
    await page.goto('/');
    await expect(finder(page).getByLabel('Ou escolhe o círculo na lista')).toBeVisible();
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });

    const fits = async () => {
      // Measured once the page is still: a page that has yet to fill always fits.
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    };
    await fits();

    await finder(page).getByLabel('O teu código postal').fill('0000');
    await finder(page).getByRole('button', { name: 'Ver' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await fits();

    await finder(page)
      .getByLabel('Ou escolhe o círculo na lista')
      .selectOption({ label: 'Viana do Castelo' });
    await finder(page).getByRole('button', { name: 'Escolher', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Eleitos por Viana do Castelo' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Votado nos últimos 7 dias' })).toBeVisible();
    await fits();
    for (const name of ['Mudar de círculo', 'Esquecer']) {
      await expect(finder(page).getByRole('button', { name })).toBeInViewport({ ratio: 1 });
    }

    await finder(page).getByRole('button', { name: 'Esquecer' }).click();
    await finder(page).getByRole('button', { name: 'Usar sem escolher' }).click();
    await expect(finder(page)).toContainText('sem escolher um círculo');
    await fits();
  });

  test("the first render of a returning reader's page needs little data", async ({ page }) => {
    const asked = await mockBackend(page, { votes: 30 });
    await remembered(page, 'lisboa', 'Lisboa');
    await page.goto('/');
    await expect(page.getByText('Os primeiros 5 de 48 deputados em funções')).toBeVisible();
    await page.waitForLoadState('networkidle');

    const bytes = asked.reduce((sum, request) => sum + request.bytes, 0);
    const byTable = new Map<string, number>();
    for (const request of asked) {
      const table = new URL(request.url).pathname.split('/rest/v1/')[1];
      byTable.set(table, (byTable.get(table) ?? 0) + request.bytes);
    }
    test.info().annotations.push({
      type: 'api-bytes',
      description: `${bytes} B: ${[...byTable].map(([table, size]) => `${table}=${size}`).join(', ')}`,
    });
    // Five votes travel, however many the week held.
    expect(byTable.get('party_votes')).toBeLessThan(5_000);
    expect(bytes).toBeLessThan(100_000);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`passes axe in every state, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockBackend(page);
      await page.goto('/');

      const noViolations = async () => {
        await page.waitForLoadState('networkidle');
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze();
        expect(
          violations.map(
            ({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`
          )
        ).toEqual([]);
      };

      await expect(finder(page).getByLabel('Ou escolhe o círculo na lista')).toBeVisible();
      await noViolations();

      await finder(page).getByRole('button', { name: 'Escolher', exact: true }).click();
      await expect(page.getByRole('alert')).toHaveText('Escolhe um círculo da lista.');
      await finder(page).getByLabel('O teu código postal').fill('0000');
      await finder(page).getByRole('button', { name: 'Ver' }).click();
      await expect(page.getByRole('alert').first()).toBeVisible();
      await noViolations();

      await finder(page).getByLabel('O teu código postal').fill('4000');
      await finder(page).getByRole('button', { name: 'Ver' }).click();
      await expect(page.getByRole('heading', { name: 'Eleitos por Porto' })).toBeVisible();
      await expect(page.getByText('Aqui estão as 5 mais recentes de 8.')).toBeVisible();
      await noViolations();

      await finder(page).getByRole('button', { name: 'Esquecer' }).click();
      await finder(page).getByRole('button', { name: 'Usar sem escolher' }).click();
      await expect(page.getByRole('heading', { name: 'Votado nos últimos 7 dias' })).toBeVisible();
      await noViolations();
    });
  }
});
