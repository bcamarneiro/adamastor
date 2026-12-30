import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const MOCK_PETITIONS = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    external_id: '34251',
    number: '24',
    session: '1',
    legislature: 17,
    legislature_roman: 'XVII',
    subject: 'Medidas de proteção animal e fiscalização municipal',
    author: 'Cidadão Exemplo Privado',
    status: 'Concluída',
    entered_at: '2025-07-16',
    signatures: 23349,
    initial_signatures: null,
    text_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=34251',
    debate_at: '2026-12-18',
    archived_at: '2026-04-21',
    originated_initiative_external_ids: ['377432', '377475'],
    observations: null,
    documents: [
      {
        title: 'Texto final da petição',
        type: 'Texto final',
        date: '2025-07-23',
        url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=34251',
      },
    ],
    links: [],
    updated_at: '2026-12-29T07:00:00Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    external_id: '44365',
    number: '126',
    session: '1',
    legislature: 17,
    legislature_roman: 'XVII',
    subject: 'Apoio à habitação para famílias monoparentais',
    author: 'Cidadão Exemplo Dois',
    status: 'Aguarda deliberação sobre a sua admissibilidade',
    entered_at: '2026-01-26',
    signatures: 12,
    initial_signatures: null,
    text_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=44365',
    debate_at: null,
    archived_at: null,
    originated_initiative_external_ids: [],
    observations: null,
    documents: [],
    links: [],
    updated_at: '2026-12-29T07:00:00Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    external_id: '34220',
    number: '1',
    session: '1',
    legislature: 17,
    legislature_roman: 'XVII',
    subject: 'Alteração ao sistema eleitoral parlamentar',
    author: 'Cidadão Exemplo Três',
    status: 'Concluída',
    entered_at: '2025-06-05',
    signatures: 169,
    initial_signatures: null,
    text_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=34220',
    debate_at: null,
    archived_at: '2025-09-10',
    originated_initiative_external_ids: [],
    observations: null,
    documents: [],
    links: [],
    updated_at: '2026-12-29T07:00:00Z',
  },
];

const MOCK_STEPS = [
  {
    id: '00000000-0000-4000-8000-000000000101',
    petition_id: '00000000-0000-4000-8000-000000000001',
    committee_external_id: '8453',
    committee_name: 'Comissão de Agricultura e Pescas',
    committee_number: '7',
    step_order: 0,
    status: 'Concluída',
    referred_at: '2025-07-18',
    admitted_at: '2025-09-09',
    reopened_at: '2025-09-09',
    sent_to_par_at: '2026-04-22',
    archived_at: '2026-04-21',
    hearings: [
      {
        id: '179934',
        date: '2026-03-25',
        title: 'Audição em 2026-03-25 com Associação Exemplo',
        entities: null,
        type: null,
      },
    ],
    final_reports: [
      {
        date: '2026-04-21',
        vote_date: '2026-04-21',
        result: 'Aprovado',
        unanimous: true,
        title: 'Relatório final',
        url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=relatorio',
      },
    ],
    documents: [],
  },
];

const MOCK_INITIATIVES = [
  {
    external_id: '377432',
    number: '101/XVII/1',
    type: 'Projeto de Resolução',
    title: 'Recomenda ao Governo medidas de proteção animal',
    status: 'Aprovado',
  },
];

async function mockPetitionsApi(page: Page, mode: 'populated' | 'missing' = 'populated') {
  await page.route('**/rest/v1/sync_state*', async (route) => {
    const url = new URL(route.request().url());
    const isSingle = route.request().headers().accept?.includes('vnd.pgrst.object+json');
    if (url.searchParams.get('dataset') === 'eq.peticoes') {
      const payload = mode === 'populated' ? { last_synced_at: '2026-12-29T07:00:00Z' } : null;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(isSingle ? payload : payload ? [payload] : []),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ last_synced_at: '2026-12-29T07:00:00Z' }]),
    });
  });

  await page.route('**/rest/v1/petitions*', async (route) => {
    if (mode === 'missing') {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'PGRST205',
          message: "Could not find the table 'public.petitions' in the schema cache",
        }),
      });
      return;
    }

    const url = new URL(route.request().url());
    const select = url.searchParams.get('select') ?? '';
    const externalEq = url.searchParams.get('external_id');
    const statusEq = url.searchParams.get('status');
    const subjectFilter = url.searchParams.get('subject');
    const enteredFilters = url.searchParams.getAll('entered_at');

    let rows = [...MOCK_PETITIONS];
    if (externalEq?.startsWith('eq.')) {
      const target = externalEq.slice(3);
      rows = rows.filter((p) => p.external_id === target);
    }
    if (statusEq?.startsWith('eq.')) {
      const target = statusEq.slice(3);
      rows = rows.filter((p) => p.status === target);
    }
    if (subjectFilter?.startsWith('imatch.')) {
      const pattern = new RegExp(subjectFilter.slice(7), 'i');
      rows = rows.filter((p) => pattern.test(p.subject));
    }
    for (const f of enteredFilters) {
      if (f.startsWith('gte.')) rows = rows.filter((p) => p.entered_at >= f.slice(4));
      if (f.startsWith('lte.')) rows = rows.filter((p) => p.entered_at <= f.slice(4));
    }

    // List queries must never request `author` — enforce it in the mock as well.
    if (!select.includes('author')) {
      rows = rows.map(({ author: _author, ...rest }) => rest) as typeof MOCK_PETITIONS;
    }

    const isSingle = route.request().headers().accept?.includes('vnd.pgrst.object+json');
    if (isSingle) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(rows[0] ?? null),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(rows),
    });
  });

  // Records the path of a proposal also asks for; none in this sample.
  for (const table of ['agenda_events', 'decree_processes', 'diplomas', 'theme_items', 'parties']) {
    await page.route(`**/rest/v1/${table}*`, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
  }
  await page.route('**/rest/v1/rpc/get_decree_processes_summary*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ legislature: 17, last_synced_at: '2026-12-29T07:00:00Z' }),
    });
  });

  await page.route('**/rest/v1/petition_committee_steps*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mode === 'populated' ? MOCK_STEPS : []),
    });
  });

  await page.route('**/rest/v1/initiatives*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mode === 'populated' ? MOCK_INITIATIVES : []),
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

test.describe('Petições', () => {
  test('lista petições, aplica filtros no endereço e nunca expõe nomes de peticionários na lista', async ({
    page,
  }) => {
    await mockPetitionsApi(page, 'populated');
    await page.goto('/peticoes');
    await page.waitForLoadState('networkidle');

    // Facts block
    await expect(page.getByTestId('petitions-total')).toHaveText('3');
    // Durations: 97 days (34220) and 279 days (34251) -> median 188 days
    await expect(page.getByTestId('petitions-median-days')).toHaveText('188 dias');
    await expect(page.getByText(/29 de dezembro de 2026/)).toBeVisible();

    // All three petitions visible, zero author names rendered on list page
    await expect(page.getByTestId('petition-row')).toHaveCount(3);
    await expect(page.locator('main')).not.toContainText('Cidadão Exemplo Privado');

    // Filter by state
    await page.getByRole('button', { name: 'Concluída' }).click();
    await expect(page).toHaveURL(/estado=concluida/);
    await expect(page.getByTestId('petition-row')).toHaveCount(2);

    // Filter by subject search (accent-insensitive, keeps focus)
    const search = page.getByLabel('Pesquisar por assunto');
    await search.pressSequentially('protecao', { delay: 50 });
    await expect(page).toHaveURL(/q=protecao/);
    await expect(search).toBeFocused();
    await expect(page.getByTestId('petition-row')).toHaveCount(1);
    await expect(page.getByRole('link', { name: /Medidas de proteção animal/ })).toBeVisible();

    // Filter by year
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await page.getByRole('button', { name: '2026' }).click();
    await expect(page).toHaveURL(/ano=2026/);
    await expect(page.getByTestId('petition-row')).toHaveCount(1);
  });

  test('página da petição mostra o percurso das iniciativas originadas, cronologia sem datas ISO, texto oficial e nunca expõe o peticionário', async ({
    page,
  }) => {
    const requestedSelects: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/rest/v1/petitions')) {
        requestedSelects.push(new URL(req.url()).searchParams.get('select') ?? '');
      }
    });

    await mockPetitionsApi(page, 'populated');
    await page.goto('/peticoes/34251');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Medidas de proteção animal'
    );
    await expect(page.getByTestId('petition-timeline')).toContainText(
      'Entrada na Assembleia da República'
    );
    await expect(page.getByTestId('petition-timeline')).toContainText('2 dias depois');
    await expect(page.getByTestId('petition-timeline')).toContainText('Audição em comissão');
    await expect(page.getByTestId('petition-timeline')).toContainText(
      'Audição com Associação Exemplo'
    );
    await expect(page.getByTestId('petition-timeline')).not.toContainText('2026-03-25');
    await expect(page.getByTestId('petition-timeline')).toContainText('Debate em plenário');

    // Official text link
    await expect(
      page.getByRole('link', { name: 'Ler texto oficial da petição (PDF)' })
    ).toHaveAttribute('href', 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=34251');

    // The path comes right after the cover: one group per initiative the petition gave rise to,
    // in the order of the official record, with this petition as the current step of each.
    const path = page.getByTestId('proposal-path');
    await expect(path.getByTestId('path-incomplete')).toHaveCount(0);
    const groups = path.getByTestId('path-group');
    await expect(groups).toHaveCount(2);
    await expect(
      groups
        .nth(0)
        .getByRole('heading', { name: 'Recomenda ao Governo medidas de proteção animal' })
    ).toBeVisible();
    await expect(groups.nth(0).locator('[aria-current="step"]')).toContainText(
      'Petição que deu origem à iniciativa'
    );
    await expect(path.locator('a[href="/peticoes/34251"]')).toHaveCount(0);
    // Linked internally when we hold the initiative, to the official record when we do not.
    await expect(
      groups.nth(0).getByRole('link', { name: /^Entrada na Assembleia da República/ })
    ).toHaveAttribute('href', '/initiatives/377432/details');
    await expect(groups.nth(1)).toContainText('Sem registo desta iniciativa nos nossos dados.');
    await expect(groups.nth(1).locator('a[href^="/initiatives/"]')).toHaveCount(0);
    await expect(groups.nth(1).getByRole('link', { name: /Ver no parlamento.pt/ })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=377475'
    );
    await expect(page.getByRole('heading', { name: 'Iniciativas originadas' })).toHaveCount(0);

    // Petitioner is off by default: never requested, never rendered, never in title/meta
    expect(requestedSelects.length).toBeGreaterThan(0);
    for (const select of requestedSelects) {
      expect(select).not.toContain('author');
    }
    await expect(page.getByTestId('petition-author')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('Peticionário');
    await expect(page.locator('body')).not.toContainText('Cidadão Exemplo Privado');
    await expect(page).toHaveTitle(/Petição n\.º 24\/XVII\/1/);
    const title = await page.title();
    expect(title).not.toContain('Cidadão Exemplo Privado');
    const description = await page
      .locator('meta[name="description"]')
      .first()
      .getAttribute('content');
    expect(description ?? '').not.toContain('Cidadão Exemplo Privado');
  });

  test('mostra "sem dados" sem erro quando a tabela petitions ainda não existe', async ({
    page,
  }) => {
    await mockPetitionsApi(page, 'missing');
    await page.goto('/peticoes');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('petitions-total')).toHaveText('sem dados');
    await expect(page.getByTestId('petitions-median-days')).toHaveText('sem dados');
    await expect(page.getByText('Sem dados de petições de momento.')).toBeVisible();
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`axe WCAG 2.2 AA em ${colorScheme} na lista e no detalhe`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await mockPetitionsApi(page, 'populated');

      await page.goto('/peticoes');
      await page.waitForLoadState('networkidle');
      await expectNoViolations(page);

      await page.goto('/peticoes/34251');
      await page.waitForLoadState('networkidle');
      await expectNoViolations(page);
    });
  }

  for (const route of ['/peticoes', '/peticoes/34251']) {
    test(`${route} cabe num telemóvel (390px) com texto a 200%`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await mockPetitionsApi(page, 'populated');
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('main').getByText('A carregar')).toHaveCount(0);
      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
