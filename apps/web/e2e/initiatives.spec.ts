import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Route, test } from '@playwright/test';

interface MockVote {
  id: string;
  external_id: string;
  session_number: number | null;
  voted_at: string;
  result: 'approved' | 'rejected';
  is_unanimous: boolean;
  parties_favor: string[];
  parties_against: string[];
  parties_abstain: string[];
}

interface MockAuthor {
  deputies: {
    id: string;
    name: string;
    short_name: string;
    parties: { acronym: string; color: string };
  };
}

interface MockInitiative {
  id: string;
  external_id: string;
  title: string;
  number: string | null;
  type: string | null;
  type_desc: string | null;
  status: string | null;
  submitted_at: string | null;
  legislature: number;
  source_url: string | null;
  party_votes: MockVote[];
  initiative_authors?: MockAuthor[];
}

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, HEAD, OPTIONS',
  'access-control-expose-headers': 'content-range',
};

function buildMockInitiatives(): MockInitiative[] {
  const special: MockInitiative[] = [
    {
      id: '00000000-0000-4000-8000-000000000001',
      external_id: '315001',
      title: 'Lei de Bases da Habitação Acessível',
      number: '101',
      type: 'Proposta de Lei',
      type_desc: null,
      status: 'Votação final global',
      submitted_at: '2026-06-20',
      legislature: 17,
      source_url: null,
      party_votes: [
        {
          id: 'vote-1',
          external_id: 'v-ext-1',
          session_number: 58,
          voted_at: '2026-06-25',
          result: 'approved',
          is_unanimous: false,
          parties_favor: ['PSD', 'CDS-PP', 'PS'],
          parties_against: ['CH'],
          parties_abstain: ['IL'],
        },
      ],
      initiative_authors: [
        {
          deputies: {
            id: 'dep-uuid-1',
            name: 'Ana Paula Ferreira',
            short_name: 'Ana Ferreira',
            parties: { acronym: 'PS', color: '#FF66B2' },
          },
        },
      ],
    },
    {
      id: '00000000-0000-4000-8000-000000000002',
      external_id: '315002',
      title: 'Reforço do Serviço Nacional de Saúde nas zonas rurais',
      number: '102',
      type: 'Projeto de Lei',
      type_desc: null,
      status: 'Baixa comissão especialidade',
      submitted_at: '2026-06-18',
      legislature: 17,
      source_url: null,
      party_votes: [],
      initiative_authors: [],
    },
    {
      id: '00000000-0000-4000-8000-000000000003',
      external_id: '315003',
      title: 'Recomendação sobre transportes públicos intermunicipais',
      number: '103',
      type: 'Projeto de Resolução',
      type_desc: null,
      status: 'Anúncio',
      submitted_at: '2026-06-15',
      legislature: 17,
      source_url: null,
      party_votes: [
        {
          id: 'vote-2',
          external_id: 'v-ext-2',
          session_number: 55,
          voted_at: '2026-06-19',
          result: 'rejected',
          is_unanimous: false,
          parties_favor: ['L', 'BE'],
          parties_against: ['PSD', 'CH'],
          parties_abstain: ['PS'],
        },
      ],
      initiative_authors: [],
    },
  ];

  // Fill to 35 initiatives total so page 1 has 30 items and page 2 has 5 items.
  for (let i = 4; i <= 35; i++) {
    const day = String(Math.max(1, 28 - ((i - 4) % 28))).padStart(2, '0');
    const month = i <= 20 ? '05' : '04';
    special.push({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      external_id: String(315000 + i),
      title: `Projeto legislativo de ordenamento n.º ${i}`,
      number: String(100 + i),
      type: i % 3 === 0 ? 'Projeto de Resolução' : 'Projeto de Lei',
      type_desc: null,
      status: i % 2 === 0 ? 'Anúncio' : 'Baixa comissão especialidade',
      submitted_at: `2026-${month}-${day}`,
      legislature: 17,
      source_url: null,
      party_votes: [],
      initiative_authors: [],
    });
  }

  return special;
}

function parseRange(url: URL, route: Route): [number, number] {
  const offsetParam = url.searchParams.get('offset');
  const limitParam = url.searchParams.get('limit');
  if (offsetParam !== null || limitParam !== null) {
    const start = Number(offsetParam ?? 0);
    const limit = Number(limitParam ?? 1000);
    return [start, start + limit - 1];
  }
  const header = route.request().headers().range;
  if (!header) return [0, 999];
  const match = header.match(/(\d+)-(\d+)/);
  if (!match) return [0, 999];
  return [Number(match[1]), Number(match[2])];
}

function extractRegex(filterValue: string | null): RegExp | null {
  if (!filterValue) return null;
  const raw = filterValue.replace(/^imatch\./, '').replace(/^"|"$/g, '');
  return new RegExp(raw, 'i');
}

async function mockSupabaseInitiatives(
  page: Page,
  options: {
    initiatives?: MockInitiative[];
    failInitiatives?: boolean;
    legislature?: { legislature_number: number; legislature_roman: string } | null;
  } = {}
) {
  const dataset = options.initiatives ?? buildMockInitiatives();
  const legislature =
    options.legislature === undefined
      ? { legislature_number: 17, legislature_roman: 'XVII' }
      : options.legislature;
  let shouldFail = Boolean(options.failInitiatives);

  await page.route('**/rest/v1/**', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const url = new URL(request.url());
    const table = url.pathname.split('/rest/v1/')[1] ?? '';
    const accept = request.headers().accept ?? '';
    const wantsSingleObject = accept.includes('application/vnd.pgrst.object+json');

    if (table === 'sync_state') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS_HEADERS,
        body: JSON.stringify([{ last_synced_at: new Date().toISOString() }]),
      });
      return;
    }

    if (table === 'legislature_config') {
      const rows = legislature ? [legislature] : [];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS_HEADERS,
        body: JSON.stringify(wantsSingleObject ? (rows[0] ?? null) : rows),
      });
      return;
    }

    if (table === 'initiatives') {
      if (shouldFail) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          headers: CORS_HEADERS,
          body: JSON.stringify({ message: 'Database unavailable' }),
        });
        return;
      }

      const select = url.searchParams.get('select') ?? '';
      let filtered = [...dataset];

      const legParam = url.searchParams.get('legislature');
      if (legParam?.startsWith('eq.')) {
        const legNum = Number(legParam.slice(3));
        filtered = filtered.filter((item) => item.legislature === legNum);
      }

      const externalIdParam = url.searchParams.get('external_id');
      if (externalIdParam?.startsWith('eq.')) {
        const target = externalIdParam.slice(3);
        filtered = filtered.filter((item) => item.external_id === target);
      }

      const orParam = url.searchParams.get('or');
      if (orParam) {
        const uuidMatch = orParam.match(/id\.eq\.([^,)]+)/);
        const extMatch = orParam.match(/external_id\.eq\.([^,)]+)/);
        if (uuidMatch || extMatch) {
          filtered = filtered.filter(
            (item) => item.id === uuidMatch?.[1] || item.external_id === extMatch?.[1]
          );
        }
        const typeMatch = orParam.match(/type\.imatch\."([^"]+)"/);
        if (typeMatch) {
          const regex = new RegExp(typeMatch[1].replace(/\\\\/g, '\\'), 'i');
          filtered = filtered.filter(
            (item) => regex.test(item.type ?? '') || regex.test(item.type_desc ?? '')
          );
        }
      }

      const titleRe = extractRegex(url.searchParams.get('title'));
      if (titleRe) {
        filtered = filtered.filter((item) => titleRe.test(item.title));
      }

      const statusRe = extractRegex(url.searchParams.get('status'));
      if (statusRe) {
        filtered = filtered.filter((item) => statusRe.test(item.status ?? ''));
      }

      if (select.includes('party_votes!inner')) {
        filtered = filtered.filter((item) => item.party_votes.length > 0);
      }

      const [start, end] = parseRange(url, route);
      const slice = filtered.slice(start, end + 1);
      const contentRange =
        slice.length > 0
          ? `${start}-${start + slice.length - 1}/${filtered.length}`
          : `*/${filtered.length}`;

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { ...CORS_HEADERS, 'content-range': contentRange },
        body: JSON.stringify(wantsSingleObject ? (slice[0] ?? null) : slice),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS_HEADERS,
      body: JSON.stringify([]),
    });
  });

  return {
    setFail: (value: boolean) => {
      shouldFail = value;
    },
  };
}

const rows = (page: Page) => page.getByRole('list', { name: 'Iniciativas' }).getByRole('listitem');
const toggles = (page: Page) => rows(page).getByRole('heading', { level: 2 }).getByRole('button');

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`)
  ).toEqual([]);
}

test.describe('Initiatives (database-backed)', () => {
  test('loads paginated initiatives with legislature from legislature_config and pages forward', async ({
    page,
  }) => {
    await mockSupabaseInitiatives(page);
    await page.goto('/initiatives');

    await expect(page.getByRole('heading', { level: 1, name: 'Iniciativas' })).toBeVisible();
    await expect(page.getByText('XVII Legislatura').first()).toBeVisible();
    await expect(page.getByRole('note')).toHaveCount(0);
    await expect(rows(page)).toHaveCount(30);
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      'A mostrar 30 de 35 iniciativas, da mais recente para a mais antiga'
    );

    const loadMore = page.getByRole('button', { name: 'Ver mais iniciativas' });
    await expect(loadMore).toBeVisible();
    await loadMore.click();

    await expect(rows(page)).toHaveCount(35);
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      '35 iniciativas, da mais recente para a mais antiga'
    );
    await expect(loadMore).toHaveCount(0);
    await expect(toggles(page).nth(30)).toBeFocused();
  });

  test('the title filter ignores accents, lives in the address, and survives reload', async ({
    page,
  }) => {
    await mockSupabaseInitiatives(page);
    await page.goto('/initiatives');
    await expect(rows(page)).toHaveCount(30);

    await page.getByLabel('Palavras do título').fill('habitacao');
    await expect(page).toHaveURL(/\?q=habitacao$/);
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('Lei de Bases da Habitação Acessível');

    await page.reload();
    await expect(page.getByLabel('Palavras do título')).toHaveValue('habitacao');
    await expect(rows(page)).toHaveCount(1);

    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(page).toHaveURL(/\/initiatives$/);
    await expect(rows(page)).toHaveCount(30);
  });

  test('filters by type and by recorded votes', async ({ page }) => {
    await mockSupabaseInitiatives(page);
    await page.goto('/initiatives');
    await expect(rows(page)).toHaveCount(30);

    await page.getByLabel('Tipo').selectOption('Proposta de Lei');
    await expect(page).toHaveURL(/tipo=Proposta\+de\+Lei/);
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('Proposta de Lei n.º 101');

    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await page.getByRole('button', { name: 'Com votação registada' }).click();
    await expect(page).toHaveURL(/votacao=com/);
    await expect(rows(page)).toHaveCount(2);
  });

  test('shows empty state when nothing matches and error state with working retry', async ({
    page,
  }) => {
    const controller = await mockSupabaseInitiatives(page, { failInitiatives: true });
    await page.goto('/initiatives');

    await expect(page.getByRole('alert')).toContainText('Erro ao carregar as iniciativas');
    controller.setFail(false);
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(rows(page)).toHaveCount(30);

    await page.getByLabel('Palavras do título').fill('zzzzqqqq');
    await expect(page.getByText('Não há iniciativas com esses critérios.')).toBeVisible();
  });

  test('a row opens and closes with the keyboard and shows party votes', async ({ page }) => {
    await mockSupabaseInitiatives(page);
    await page.goto('/initiatives');

    const first = toggles(page).first();
    await expect(first).toHaveAttribute('aria-expanded', 'false');

    await first.focus();
    await page.keyboard.press('Enter');
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await expect(
      page.getByRole('heading', { level: 3, name: 'Votações registadas' })
    ).toBeVisible();
    await expect(page.getByText('PSD, CDS-PP, PS')).toBeVisible();

    await page.keyboard.press('Enter');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
  });

  test('each row leads to its detail page, and an old unmatched id shows not-found', async ({
    page,
  }) => {
    await mockSupabaseInitiatives(page);
    await page.goto('/initiatives');

    await rows(page)
      .first()
      .getByRole('link', { name: /^Detalhes/ })
      .click();

    await expect(page).toHaveURL(/\/initiatives\/315001\/details$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Lei de Bases da Habitação Acessível' })
    ).toBeVisible();
    await expect(page.getByText('PSD, CDS-PP, PS')).toBeVisible();
    await expect(page.getByRole('link', { name: /Ana Ferreira/ })).toHaveAttribute(
      'href',
      '/deputado/dep-uuid-1'
    );
    await expect(page.getByRole('link', { name: 'Ver no parlamento.pt' })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=315001'
    );

    await page.goto('/initiatives/old-xvi-999999/details');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Iniciativa não encontrada' })
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver todas as iniciativas' })).toHaveAttribute(
      'href',
      '/initiatives'
    );
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`meets WCAG 2.2 AA in ${colorScheme} mode (list, expanded row, and details)`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockSupabaseInitiatives(page);

      await page.goto('/initiatives');
      await expect(rows(page)).toHaveCount(30);
      await expectNoViolations(page);

      await toggles(page).first().click();
      await expectNoViolations(page);

      await page.goto('/initiatives/315001/details');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoViolations(page);
    });
  }

  test('fits a 390px phone at 200% text size without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockSupabaseInitiatives(page);

    for (const route of ['/initiatives', '/initiatives/315001/details']) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await page.waitForTimeout(200);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${route} horizontal overflow`).toBeLessThanOrEqual(0);
    }
  });
});
