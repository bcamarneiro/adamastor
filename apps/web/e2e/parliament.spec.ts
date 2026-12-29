import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Route, test } from '@playwright/test';

interface MockDeputy {
  id: string;
  external_id: string;
  name: string;
  short_name: string;
  is_active: boolean;
  mandate_start: string;
  mandate_end: string | null;
  legislature: number;
  parties: { id: string; acronym: string; color: string };
  districts: { id: string; name: string };
  deputy_status_history: Array<{ status: string; start_date: string; end_date: string | null }>;
}

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, HEAD, OPTIONS',
  'access-control-expose-headers': 'content-range',
};

const MOCK_PARTIES = [
  { id: 'party-il', acronym: 'IL', name: 'Iniciativa Liberal', color: '#00ADEF' },
  { id: 'party-ps', acronym: 'PS', name: 'Partido Socialista', color: '#FF66B2' },
  { id: 'party-psd', acronym: 'PSD', name: 'Partido Social Democrata', color: '#FF6600' },
];

const MOCK_DISTRICTS = [
  { id: 'dist-braga', name: 'Braga', slug: 'braga' },
  { id: 'dist-lisboa', name: 'Lisboa', slug: 'lisboa' },
  { id: 'dist-porto', name: 'Porto', slug: 'porto' },
];

function buildMockDeputies(): MockDeputy[] {
  const deputies: MockDeputy[] = [
    // Active deputies (55 total: page 1 has 50, page 2 has 5)
    {
      id: 'dep-uuid-001',
      external_id: '7001',
      name: 'João Manuel Silva Santos',
      short_name: 'João Silva',
      is_active: true,
      mandate_start: '2025-06-03',
      mandate_end: null,
      legislature: 17,
      parties: { id: 'party-ps', acronym: 'PS', color: '#FF66B2' },
      districts: { id: 'dist-lisboa', name: 'Lisboa' },
      deputy_status_history: [{ status: 'Efetivo', start_date: '2025-06-03', end_date: null }],
    },
    {
      id: 'dep-uuid-002',
      external_id: '7002',
      name: 'Maria Teresa Oliveira Costa',
      short_name: 'Maria Costa',
      is_active: true,
      mandate_start: '2025-06-03',
      mandate_end: null,
      legislature: 17,
      parties: { id: 'party-psd', acronym: 'PSD', color: '#FF6600' },
      districts: { id: 'dist-porto', name: 'Porto' },
      deputy_status_history: [
        { status: 'Suplente', start_date: '2025-06-03', end_date: '2025-06-05' },
        { status: 'Efetivo Temporário', start_date: '2025-06-06', end_date: null },
      ],
    },
    // Former seat-holders (2 total: held Efetivo earlier in this legislature)
    {
      id: 'dep-uuid-former-1',
      external_id: '8001',
      name: 'Ana Paula Ferreira',
      short_name: 'Ana Ferreira',
      is_active: false,
      mandate_start: '2025-06-03',
      mandate_end: '2026-01-15',
      legislature: 17,
      parties: { id: 'party-ps', acronym: 'PS', color: '#FF66B2' },
      districts: { id: 'dist-lisboa', name: 'Lisboa' },
      deputy_status_history: [
        { status: 'Efetivo', start_date: '2025-06-03', end_date: '2026-01-15' },
        { status: 'Renunciou', start_date: '2026-01-16', end_date: null },
      ],
    },
    {
      id: 'dep-uuid-former-2',
      external_id: '8002',
      name: 'António José Mendes',
      short_name: 'António Mendes',
      is_active: false,
      mandate_start: '2025-06-03',
      mandate_end: '2025-06-10',
      legislature: 17,
      parties: { id: 'party-psd', acronym: 'PSD', color: '#FF6600' },
      districts: { id: 'dist-porto', name: 'Porto' },
      deputy_status_history: [
        { status: 'Efetivo', start_date: '2025-06-03', end_date: '2025-06-10' },
        { status: 'Suspenso(Eleito)', start_date: '2025-06-11', end_date: null },
      ],
    },
    // Never-seated Suplente candidates (must NEVER be counted or listed in either mode)
    {
      id: 'dep-uuid-suplente-1',
      external_id: '9001',
      name: 'Candidato Suplente Nunca Sentado',
      short_name: 'Suplente Nunca Sentado',
      is_active: false,
      mandate_start: '2025-06-03',
      mandate_end: null,
      legislature: 17,
      parties: { id: 'party-ps', acronym: 'PS', color: '#FF66B2' },
      districts: { id: 'dist-lisboa', name: 'Lisboa' },
      deputy_status_history: [{ status: 'Suplente', start_date: '2025-06-03', end_date: null }],
    },
  ];

  // Fill active deputies to 55 total so page 1 has 50 items and page 2 has 5 items.
  for (let i = 3; i <= 55; i++) {
    const party = MOCK_PARTIES[i % MOCK_PARTIES.length];
    const district = MOCK_DISTRICTS[i % MOCK_DISTRICTS.length];
    const padded = String(i).padStart(2, '0');
    deputies.push({
      id: `dep-uuid-${String(i).padStart(3, '0')}`,
      external_id: String(7000 + i),
      name: `Deputado Modelo ${padded} Completo`,
      short_name: `Deputado ${padded}`,
      is_active: true,
      mandate_start: '2025-06-03',
      mandate_end: null,
      legislature: 17,
      parties: { id: party.id, acronym: party.acronym, color: party.color },
      districts: { id: district.id, name: district.name },
      deputy_status_history: [{ status: 'Efetivo', start_date: '2025-06-03', end_date: null }],
    });
  }

  // Add 9 more never-seated Suplentes to mirror production's inflated deputies table
  for (let i = 2; i <= 10; i++) {
    deputies.push({
      id: `dep-uuid-suplente-${i}`,
      external_id: String(9000 + i),
      name: `Outro Suplente Lista ${i}`,
      short_name: `Suplente Lista ${i}`,
      is_active: false,
      mandate_start: '2025-06-03',
      mandate_end: null,
      legislature: 17,
      parties: { id: 'party-il', acronym: 'IL', color: '#00ADEF' },
      districts: { id: 'dist-braga', name: 'Braga' },
      deputy_status_history: [{ status: 'Suplente', start_date: '2025-06-03', end_date: null }],
    });
  }

  return deputies.sort((a, b) => a.short_name.localeCompare(b.short_name, 'pt'));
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

async function mockSupabaseParliament(
  page: Page,
  options: {
    deputies?: MockDeputy[];
    failDeputies?: boolean;
    legislature?: { legislature_number: number; legislature_roman: string } | null;
  } = {}
) {
  const dataset = options.deputies ?? buildMockDeputies();
  const legislature =
    options.legislature === undefined
      ? { legislature_number: 17, legislature_roman: 'XVII' }
      : options.legislature;
  let shouldFail = Boolean(options.failDeputies);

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

    if (table === 'parties') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS_HEADERS,
        body: JSON.stringify(MOCK_PARTIES),
      });
      return;
    }

    if (table === 'districts') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS_HEADERS,
        body: JSON.stringify(MOCK_DISTRICTS),
      });
      return;
    }

    if (table === 'deputies') {
      if (shouldFail) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          headers: CORS_HEADERS,
          body: JSON.stringify({ message: 'Database error' }),
        });
        return;
      }

      const select = url.searchParams.get('select') ?? '';
      let filtered = [...dataset];

      const legParam = url.searchParams.get('legislature');
      if (legParam?.startsWith('eq.')) {
        const legNum = Number(legParam.slice(3));
        filtered = filtered.filter((d) => d.legislature === legNum);
      }

      const activeParam = url.searchParams.get('is_active');
      if (activeParam === 'eq.true') {
        filtered = filtered.filter((d) => d.is_active);
      } else if (activeParam === 'eq.false') {
        filtered = filtered.filter((d) => !d.is_active);
      }

      if (select.includes('seated:deputy_status_history!inner')) {
        const seatedStatus = url.searchParams.get('seated.status') ?? '';
        const pattern = seatedStatus.replace(/^ilike\./, '').replace(/[%*]/g, '');
        const re = new RegExp(pattern, 'i');
        filtered = filtered.filter((d) => d.deputy_status_history.some((s) => re.test(s.status)));
      }

      if (request.method() === 'HEAD') {
        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, 'content-range': `*/${filtered.length}` },
          body: '',
        });
        return;
      }

      const partyParam = url.searchParams.get('parties.acronym');
      if (partyParam?.startsWith('eq.')) {
        const acronym = partyParam.slice(3);
        filtered = filtered.filter((d) => d.parties.acronym === acronym);
      }

      const districtParam = url.searchParams.get('districts.name');
      if (districtParam?.startsWith('eq.')) {
        const districtName = districtParam.slice(3);
        filtered = filtered.filter((d) => d.districts.name === districtName);
      }

      const orParam = url.searchParams.get('or');
      if (orParam) {
        const match = orParam.match(/name\.imatch\."([^"]+)"/);
        if (match) {
          const regex = new RegExp(match[1].replace(/\\\\/g, '\\'), 'i');
          filtered = filtered.filter((d) => regex.test(d.name) || regex.test(d.short_name));
        }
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
        body: JSON.stringify(slice),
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

const rows = (page: Page) =>
  page.getByRole('list', { name: 'Deputados do Parlamento' }).getByRole('listitem');

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`)
  ).toEqual([]);
}

test.describe('Parliament (database-backed)', () => {
  test('lists and counts only active deputies ("em funções") by default and pages forward', async ({
    page,
  }) => {
    await mockSupabaseParliament(page);
    await page.goto('/parliament');

    await expect(page.getByRole('heading', { level: 1, name: 'Parlamento' })).toBeVisible();
    await expect(page.getByText('XVII Legislatura').first()).toBeVisible();
    await expect(page.getByRole('note')).toHaveCount(0);
    await expect(page.getByText('Deputados em funções', { exact: true })).toBeVisible();
    // 55 active deputies (not 67 including former & never-seated Suplentes)
    await expect(page.locator('dd').first()).toHaveText('55');
    await expect(rows(page)).toHaveCount(50);
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      'A mostrar 50 de 55 deputados em funções, por ordem alfabética'
    );
    await expect(page.getByText('Ana Ferreira')).toHaveCount(0);
    await expect(page.getByText('Suplente Nunca Sentado')).toHaveCount(0);

    const loadMore = page.getByRole('button', { name: 'Ver mais deputados' });
    await loadMore.click();

    await expect(rows(page)).toHaveCount(55);
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      '55 deputados em funções, por ordem alfabética'
    );
    await expect(loadMore).toHaveCount(0);
    await expect(rows(page).nth(50).getByRole('link')).toBeFocused();
  });

  test('can include former seat-holders in this legislature while still excluding never-seated suplentes', async ({
    page,
  }) => {
    await mockSupabaseParliament(page);
    await page.goto('/parliament');
    await expect(rows(page)).toHaveCount(50);

    await page.getByRole('button', { name: 'Em funções e mandatos anteriores' }).click();
    await expect(page).toHaveURL(/\?mandato=todos$/);
    // 55 active + 2 former seat-holders = 57 (10 never-seated Suplentes excluded)
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      'A mostrar 50 de 57 deputados (em funções e mandatos anteriores), por ordem alfabética'
    );

    const anaRow = rows(page).filter({ hasText: 'Ana Ferreira' }).first();
    await expect(anaRow).toContainText('Renunciou');
    await expect(anaRow.getByRole('link')).toHaveAttribute('href', '/deputado/dep-uuid-former-1');

    // Never-seated Suplente must not appear even when searched explicitly
    await page.getByLabel('Nome').fill('Suplente');
    await expect(page.getByText('Sem deputados')).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('button', { name: 'Em funções e mandatos anteriores' })
    ).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(page).toHaveURL(/\/parliament$/);
    await expect(page.getByRole('button', { name: 'Em funções', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(rows(page)).toHaveCount(50);
  });

  test('filters by accent-insensitive name, district, and party in the address', async ({
    page,
  }) => {
    await mockSupabaseParliament(page);
    await page.goto('/parliament');
    await expect(rows(page)).toHaveCount(50);

    await page.getByLabel('Nome').fill('joao');
    await expect(page).toHaveURL(/\?q=joao$/);
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('João Silva');

    await page.getByLabel('Círculo').selectOption('Lisboa');
    await page.getByLabel('Partido').selectOption('PS');
    await expect(page).toHaveURL(/\?q=joao&circulo=Lisboa&partido=PS$/);

    await page.reload();
    await expect(page.getByLabel('Nome')).toHaveValue('joao');
    await expect(page.getByLabel('Círculo')).toHaveValue('Lisboa');
    await expect(page.getByLabel('Partido')).toHaveValue('PS');
    await expect(rows(page)).toHaveCount(1);

    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(page).toHaveURL(/\/parliament$/);
    await expect(rows(page)).toHaveCount(50);
  });

  test('shows empty state and error state with retry recovery', async ({ page }) => {
    const controller = await mockSupabaseParliament(page, { failDeputies: true });
    await page.goto('/parliament');

    await expect(page.getByRole('alert')).toContainText('Erro ao carregar dados');
    controller.setFail(false);
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(rows(page)).toHaveCount(50);

    await page.getByLabel('Nome').fill('zzzzqqqq');
    await expect(page.getByText('Sem deputados')).toBeVisible();
    await expect(page.getByText('Nenhum deputado corresponde a estes filtros.')).toBeVisible();
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`meets WCAG 2.2 AA in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockSupabaseParliament(page);

      await page.goto('/parliament');
      await expect(rows(page)).toHaveCount(50);
      await expectNoViolations(page);
    });
  }

  test('fits a 390px phone at 200% text size without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockSupabaseParliament(page);

    await page.goto('/parliament');
    await expect(rows(page)).toHaveCount(50);
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
