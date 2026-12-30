import { expect, type Page, test } from '@playwright/test';
import { handleShare } from '../src/lib/share/handler';
import type { ShareBackend } from '../src/lib/share/load';

const DEPUTY_ID = '11111111-2222-4333-8444-555555555555';

const MOCK_VOTE = {
  external_id: 'V-SSR-1',
  initiative_id: '00000000-0000-0000-0000-000000001001',
  session_number: 14,
  voted_at: '2026-03-15',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['PSD', 'PS'],
  parties_against: ['CH'],
  parties_abstain: ['L'],
  initiatives: {
    external_id: 'INI-SSR-1',
    number: '123/XVII',
    type: 'Projeto de Lei',
    title: 'Medidas de exemplo para transportes',
  },
};

const MOCK_DIPLOMA = {
  id: '00000000-0000-0000-0000-000000002001',
  external_id: 'D-SSR-1',
  type: 'Lei',
  type_code: 'L',
  number: '12',
  civil_year: 2026,
  session: 1,
  legislature: 17,
  title: 'Aprova o regime de exemplo',
  text_url: 'https://www.parlamento.pt/texto/D-SSR-1.pdf',
  observations: null,
  is_published_dr: true,
  published_at: '2026-04-02',
  dr_number: '65',
  dr_type: 'DR I série',
  dr_url: 'https://diariodarepublica.pt/dr/detalhe/lei/12-2026',
  dar_published_at: '2026-03-20',
  dar_number: '40',
  dar_url: null,
  decree_external_id: null,
  decree_number: null,
  decree_year: null,
  activity_date: '2026-04-02',
  superseded_by_external_id: null,
  publications: [],
  diploma_initiatives: [],
};

const MOCK_DEPUTY = {
  id: DEPUTY_ID,
  external_id: '7001',
  name: 'Maria Exemplo da Silva',
  short_name: 'Maria Exemplo',
  photo_url: null,
  is_active: true,
  mandate_start: '2025-06-03',
  mandate_end: null,
  legislature: 17,
  party_id: '00000000-0000-0000-0000-000000003001',
  party_acronym: 'PS',
  party_name: 'Partido Socialista',
  party_color: '#ff66b2',
  district_id: '00000000-0000-0000-0000-000000004001',
  district_name: 'Braga',
  district_slug: 'braga',
  proposal_count: 8,
  party_votes_favor: 10,
  party_votes_against: 4,
  party_votes_abstain: 2,
  party_total_votes: 16,
  attendance_rate: 93.3,
  meetings_attended: 42,
  meetings_total: 45,
  birth_date: null,
  profession: null,
  education: null,
  bio_narrative: null,
  biography_id: null,
  biography_source_url: null,
  biography_scraped_at: null,
  last_synced_at: '2026-03-16T07:00:00+00:00',
  deputy_source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=7001',
  deputy_source_type: 'api',
  deputy_source_name: 'Parlamento',
};

const SYNC_ROWS = [{ dataset: 'iniciativas', last_synced_at: '2026-03-16T07:00:00+00:00' }];

function mockShareBackend(tables: Record<string, unknown[]>): ShareBackend {
  return {
    supabaseUrl: 'https://sample-project.supabase.co',
    supabaseKey: 'sample-public-key',
    fetch: (async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      const table = url.pathname.replace('/rest/v1/', '');
      const rows = tables[table] ?? [];
      return new Response(JSON.stringify(rows), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch,
  };
}

/**
 * Intercepts a page navigation and serves the real `dist/index.html` after running
 * `handleShare` over it — the exact document Vercel sends to crawlers and browsers.
 */
async function serveViaShareHandler(
  page: Page,
  pathname: string,
  tables: Record<string, unknown[]>
): Promise<{ status: number; rawHtml: string }> {
  let captured = { status: 0, rawHtml: '' };

  await page.route(`**${pathname}`, async (route) => {
    if (route.request().resourceType() !== 'document') {
      await route.continue();
      return;
    }

    const original = await route.fetch();
    const shell = await original.text();
    const shareRes = await handleShare(
      new Request(`http://localhost/api/share?path=${encodeURIComponent(pathname)}`, {
        method: 'GET',
      }),
      {
        backend: mockShareBackend(tables),
        loadShell: async () => shell,
      }
    );
    const rawHtml = await shareRes.text();
    captured = { status: shareRes.status, rawHtml };

    await route.fulfill({
      status: shareRes.status,
      contentType: 'text/html; charset=utf-8',
      body: rawHtml,
    });
  });

  return {
    get status() {
      return captured.status;
    },
    get rawHtml() {
      return captured.rawHtml;
    },
  };
}

async function mockClientSupabase(page: Page) {
  await page.route('**/_vercel/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/javascript; charset=utf-8',
      body: '',
    });
  });

  await page.route('**/rest/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const table = url.pathname.replace('/rest/v1/', '');
    const accept = route.request().headers().accept ?? '';
    const wantsObject = accept.includes('application/vnd.pgrst.object+json');

    const fulfillRows = async (rows: unknown[]) => {
      if (wantsObject) {
        await route.fulfill({
          status: rows.length > 0 ? 200 : 406,
          contentType: 'application/json',
          json: rows[0] ?? { code: 'PGRST116', message: 'Not found' },
        });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', json: rows });
    };

    if (table === 'party_votes') {
      const ext = url.searchParams.get('external_id');
      if (ext === 'eq.V-SSR-1') return fulfillRows([MOCK_VOTE]);
      if (ext?.startsWith('eq.')) return fulfillRows([]);
      return fulfillRows([MOCK_VOTE]);
    }
    if (table === 'diplomas') {
      const ext = url.searchParams.get('external_id');
      if (ext === 'eq.D-SSR-1') return fulfillRows([MOCK_DIPLOMA]);
      return fulfillRows([]);
    }
    if (table === 'deputy_details') {
      const id = url.searchParams.get('id');
      if (id === `eq.${DEPUTY_ID}`) return fulfillRows([MOCK_DEPUTY]);
      return fulfillRows([]);
    }
    if (table === 'sync_state') return fulfillRows(SYNC_ROWS);
    return fulfillRows([]);
  });
}

test.describe('server-injected semantic summary and app boot', () => {
  test('React replaces the vote summary cleanly with no duplicate h1 or hydration errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
      if (msg.type() === 'warning' && /hydrat/i.test(msg.text())) warnings.push(msg.text());
    });

    await mockClientSupabase(page);
    const served = await serveViaShareHandler(page, '/votacoes/V-SSR-1', {
      party_votes: [MOCK_VOTE],
      sync_state: SYNC_ROWS,
    });

    await page.goto('/votacoes/V-SSR-1');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Medidas de exemplo para transportes' })
    ).toBeVisible();
    // Interactive chrome from React is mounted over the static summary.
    await expect(page.getByRole('contentinfo')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Como votou cada grupo parlamentar' })
    ).toBeVisible();

    // Verify the raw server HTML actually carried the semantic summary inside #root.
    expect(served.status).toBe(200);
    expect(served.rawHtml).toMatch(
      /<div id="root"><div[^>]*><a [^>]*href="#conteudo">[^<]*<\/a><header[\s\S]*<main/
    );
    expect(served.rawHtml).toContain('Medidas de exemplo para transportes');
    expect(served.rawHtml).toContain('DetalheIniciativa.aspx?BID=INI-SSR-1');

    // No duplicated <h1> once React runs.
    await expect(page.locator('h1')).toHaveCount(1);

    // BreadcrumbList JSON-LD remains valid in the document head.
    const jsonLdTypes = await page.evaluate(() =>
      Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(
        (el) => JSON.parse(el.textContent || '{}')['@type']
      )
    );
    expect(jsonLdTypes).toContain('BreadcrumbList');

    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  test('diploma keeps Legislation + BreadcrumbList JSON-LD and deputy replaces Person without duplicating', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await mockClientSupabase(page);
    await serveViaShareHandler(page, '/diplomas/D-SSR-1', {
      diplomas: [MOCK_DIPLOMA],
      sync_state: SYNC_ROWS,
    });
    await serveViaShareHandler(page, `/deputado/${DEPUTY_ID}`, {
      deputy_details: [MOCK_DEPUTY],
      sync_state: SYNC_ROWS,
    });

    await page.goto('/diplomas/D-SSR-1');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Aprova o regime de exemplo' })
    ).toBeVisible();
    await expect(page.locator('h1')).toHaveCount(1);

    const diplomaSchemas = await page.evaluate(() =>
      Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(
        (el) => JSON.parse(el.textContent || '{}')['@type']
      )
    );
    expect(diplomaSchemas).toContain('BreadcrumbList');
    expect(diplomaSchemas).toContain('Legislation');

    await page.goto(`/deputado/${DEPUTY_ID}`);
    await expect(page.getByRole('heading', { level: 1, name: /Maria Exemplo/ })).toBeVisible();
    await expect(page.locator('h1')).toHaveCount(1);

    const deputySchemas = await page.evaluate(() =>
      Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(
        (el) => JSON.parse(el.textContent || '{}')['@type']
      )
    );
    expect(deputySchemas.filter((t) => t === 'Person')).toHaveLength(1);
    expect(deputySchemas).toContain('BreadcrumbList');

    expect(errors).toEqual([]);
  });

  test('a 404 response with the app shell still boots React cleanly to the not-found page', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await mockClientSupabase(page);
    const served = await serveViaShareHandler(page, '/votacoes/99999999', {
      party_votes: [],
      sync_state: SYNC_ROWS,
    });

    const response = await page.goto('/votacoes/99999999');
    expect(response?.status()).toBe(404);
    expect(served.status).toBe(404);
    expect(served.rawHtml).toContain('name="robots" content="noindex"');

    // React still boots and renders the interactive not-found screen with a single h1.
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByRole('contentinfo')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('without JavaScript, a reader sees the summary and it fits 390 px at 200% text', async ({
    browser,
    baseURL,
    page,
  }) => {
    // 1. Real no-JS browser context: heading, facts, official source and related links are readable.
    const noJsContext = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    const noJsPage = await noJsContext.newPage();
    await serveViaShareHandler(noJsPage, '/votacoes/V-SSR-1', {
      party_votes: [MOCK_VOTE],
      sync_state: SYNC_ROWS,
    });
    await noJsPage.goto('/votacoes/V-SSR-1');
    await expect(
      noJsPage.getByRole('heading', { level: 1, name: 'Medidas de exemplo para transportes' })
    ).toBeVisible();
    await expect(noJsPage.getByRole('link', { name: /Assembleia da República/ })).toBeVisible();
    await expect(noJsPage.getByRole('link', { name: 'Todas as votações' })).toBeVisible();
    await noJsContext.close();

    // 2. Same raw server summary (app JS blocked so React never replaces #root) at 390 px & 200% text.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/assets/*.js', (route) => route.abort());
    await serveViaShareHandler(page, '/votacoes/V-SSR-1', {
      party_votes: [MOCK_VOTE],
      sync_state: SYNC_ROWS,
    });
    await page.goto('/votacoes/V-SSR-1');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Medidas de exemplo para transportes' })
    ).toBeVisible();
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
