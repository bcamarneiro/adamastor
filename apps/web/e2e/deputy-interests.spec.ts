import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const DEPUTY_ID = '00000000-0000-0000-0000-000000009001';

const MOCK_DEPUTY = {
  id: DEPUTY_ID,
  external_id: '90001',
  name: 'Maria Exemplo Silva',
  short_name: 'Maria Exemplo',
  photo_url: null,
  is_active: true,
  mandate_start: '2025-06-03',
  mandate_end: null,
  legislature: 17,
  biography_id: 90001,
  party_id: '00000000-0000-0000-0000-000000000001',
  party_acronym: 'PS',
  party_name: 'Partido Socialista',
  party_color: '#f15a93',
  district_id: '00000000-0000-0000-0000-000000000011',
  district_name: 'Lisboa',
  district_slug: 'lisboa',
  proposal_count: 4,
  party_votes_favor: 12,
  party_votes_against: 3,
  party_votes_abstain: 2,
  party_total_votes: 17,
  attendance_rate: 95,
  meetings_attended: 19,
  meetings_total: 20,
  birth_date: null,
  profession: 'Economista',
  education: 'Licenciatura em Economia',
  bio_narrative: 'Texto antigo raspado de cargos exercidos',
  biography_source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=90001',
  biography_scraped_at: '2026-12-20T07:00:00Z',
  last_synced_at: '2026-12-29T07:00:00Z',
  deputy_source_url: null,
  deputy_source_type: 'api',
  deputy_source_name: 'Parliament API',
};

const MOCK_PROFILE = {
  id: '00000000-0000-0000-0000-000000009100',
  deputy_id: DEPUTY_ID,
  cadastro_id: 90001,
  legislature: 17,
  profession: 'Gestora Financeira',
  source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=90001',
  synced_at: '2026-12-20T07:00:00Z',
};

const MOCK_POSITIONS = [
  {
    id: '00000000-0000-0000-0000-000000009101',
    deputy_id: DEPUTY_ID,
    legislature: 17,
    external_id: 70001,
    description:
      'Membro da Assembleia Municipal de Exemplo\nConselho diretivo de associação cívica',
    is_former: false,
    sort_order: 1,
    synced_at: '2026-12-20T07:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000009102',
    deputy_id: DEPUTY_ID,
    legislature: 17,
    external_id: 70002,
    description: 'Docente universitária em regime de tempo parcial (2015-2019)',
    is_former: true,
    sort_order: 1,
    synced_at: '2026-12-20T07:00:00Z',
  },
];

const MOCK_ORGANS = [
  {
    id: '00000000-0000-0000-0000-000000009201',
    deputy_id: DEPUTY_ID,
    legislature: 17,
    organ_type: 'commission',
    organ_external_id: 8101,
    organ_acronym: 'CEC',
    organ_name: 'Comissão de Educação e Ciência',
    membership_type: 'Efetivo',
    roles: ['Vice-Presidente'],
    synced_at: '2026-12-20T07:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000009202',
    deputy_id: DEPUTY_ID,
    legislature: 17,
    organ_type: 'commission',
    organ_external_id: 8102,
    organ_acronym: 'CCCJD',
    organ_name: 'Comissão de Cultura, Comunicação, Juventude e Desporto',
    membership_type: 'Suplente',
    roles: [],
    synced_at: '2026-12-20T07:00:00Z',
  },
];

const MOCK_DEPUTY_INITIATIVES = [
  {
    external_id: '9001',
    title: 'Regime de apoio às bibliotecas escolares',
    number: '101/XVII',
    type: 'J',
    type_desc: 'Projeto de Lei',
    status: 'Votação na generalidade',
    submitted_at: '2026-01-12',
  },
  {
    external_id: '9003',
    title: 'Programa de leitura nas escolas do interior',
    number: '103/XVII',
    type: 'J',
    type_desc: 'Projeto de Lei',
    status: null,
    submitted_at: null,
  },
];

type MockMode =
  | 'populated'
  | 'empty-tables'
  | 'absent-with-date'
  | 'missing-tables'
  | 'partial-error';

async function mockDeputyPageApi(page: Page, mode: MockMode = 'populated') {
  // The static e2e server answers Vercel's script URLs with index.html.
  await page.route('**/_vercel/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '' })
  );
  await page.route('**/rest/v1/deputy_details*', async (route) => {
    const accept = route.request().headers().accept ?? '';
    if (accept.includes('application/vnd.pgrst.object+json')) {
      await route.fulfill({ status: 200, contentType: 'application/json', json: MOCK_DEPUTY });
    } else {
      await route.fulfill({ status: 200, contentType: 'application/json', json: [MOCK_DEPUTY] });
    }
  });

  await page.route('**/rest/v1/deputy_roles*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', json: [] })
  );
  await page.route('**/rest/v1/deputy_party_history*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', json: [] })
  );
  await page.route('**/rest/v1/deputy_status_history*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', json: [] })
  );
  await page.route('**/rest/v1/plenary_attendance*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', json: [] })
  );
  await page.route('**/rest/v1/party_votes*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', json: [] })
  );
  // The latest initiatives the deputy signs: asked by deputy, never the whole table.
  await page.route('**/rest/v1/initiatives*', async (route) => {
    const url = new URL(route.request().url());
    const byDeputy = url.searchParams.get('initiative_authors.deputy_id') === `eq.${DEPUTY_ID}`;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: byDeputy && url.searchParams.get('limit') === '5' ? MOCK_DEPUTY_INITIATIVES : [],
    });
  });

  await page.route('**/rest/v1/sync_state*', async (route) => {
    const url = new URL(route.request().url());
    const accept = route.request().headers().accept ?? '';
    const isSingle = accept.includes('application/vnd.pgrst.object+json');
    if (url.searchParams.get('dataset') === 'eq.registo_biografico') {
      if (mode === 'populated' || mode === 'absent-with-date' || mode === 'partial-error') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: isSingle
            ? { last_synced_at: '2026-12-29T07:00:00Z' }
            : [{ last_synced_at: '2026-12-29T07:00:00Z' }],
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: isSingle ? null : [],
        });
      }
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: [{ last_synced_at: '2026-12-29T07:00:00Z' }],
    });
  });

  if (mode === 'missing-tables') {
    const missing = {
      status: 404,
      contentType: 'application/json',
      json: { code: 'PGRST205', message: 'Could not find the table in the schema cache' },
    };
    await page.route('**/rest/v1/deputy_declared_profiles*', (route) => route.fulfill(missing));
    await page.route('**/rest/v1/deputy_declared_positions*', (route) => route.fulfill(missing));
    await page.route('**/rest/v1/deputy_parliamentary_organs*', (route) => route.fulfill(missing));
    return;
  }

  await page.route('**/rest/v1/deputy_declared_profiles*', async (route) => {
    const method = route.request().method();
    if (method === 'HEAD') {
      const contentRange = mode === 'empty-tables' ? '*/0' : '0-0/340';
      await route.fulfill({
        status: 200,
        headers: {
          'content-range': contentRange,
          'access-control-expose-headers': 'content-range',
        },
        body: '',
      });
      return;
    }

    const accept = route.request().headers().accept ?? '';
    const isSingle = accept.includes('application/vnd.pgrst.object+json');
    if (mode === 'empty-tables' || mode === 'absent-with-date') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: isSingle ? null : [],
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: isSingle ? MOCK_PROFILE : [MOCK_PROFILE],
    });
  });

  await page.route('**/rest/v1/deputy_declared_positions*', async (route) => {
    if (mode === 'partial-error') {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        json: { code: 'XX000', message: 'simulated failure' },
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: mode === 'populated' ? MOCK_POSITIONS : [],
    });
  });

  await page.route('**/rest/v1/deputy_parliamentary_organs*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: mode === 'populated' || mode === 'partial-error' ? MOCK_ORGANS : [],
    });
  });
}

test.describe('Deputy biographical register section (/deputado/:deputyId)', () => {
  test('renders declared profession even when header has another profession, shows groups without counts, hides scraped Biografia, and uses profile synced_at', async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await mockDeputyPageApi(page, 'populated');
    await page.goto(`/deputado/${DEPUTY_ID}`);

    await expect(page.getByRole('heading', { level: 1, name: 'Maria Exemplo' })).toBeVisible();
    await expect(
      page.getByRole('heading', {
        level: 2,
        name: 'Registo biográfico: profissão, cargos e órgãos',
      })
    ).toBeVisible();

    // Header profession (from deputy_biographies) AND declared profession (from CadProfissao) both appear
    await expect(page.getByTestId('deputy-background')).toContainText('Economista');
    await expect(page.getByTestId('deputy-declared-profession')).toHaveText('Gestora Financeira');

    // Date comes from profile.synced_at (20/12/2026), not sync_state (29/12/2026)
    await expect(page.getByTestId('deputy-interests-date')).toContainText('20/12/2026');

    // Legacy scraped Biografia heading must not duplicate structured positions
    await expect(page.getByRole('heading', { level: 2, name: 'Biografia' })).toHaveCount(0);

    // Populated group starts collapsed without count, expands via keyboard
    const currentGroup = page.getByTestId('interests-group-current-positions');
    const currentToggle = currentGroup.getByRole('button');
    await expect(currentToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(currentToggle).toHaveText('Cargos e funções atuais');

    await currentToggle.focus();
    await page.keyboard.press('Enter');
    await expect(currentToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(currentGroup).toContainText('Membro da Assembleia Municipal de Exemplo');

    // Empty group on present deputy says "Nada declarado neste campo"
    await expect(page.getByTestId('interests-group-working-groups')).toContainText(
      'Nada declarado neste campo'
    );

    // Official links
    await expect(
      page.getByRole('link', { name: /Registo de Interesses do Parlamento/ })
    ).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/RegistoInteresses/Paginas/deputados-e-membrosgoverno.aspx'
    );
    const section = page.getByTestId('deputy-interests-section');
    await expect(section.getByRole('link', { name: /Fonte: parlamento\.pt/ })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=90001'
    );

    expect(pageErrors).toEqual([]);
  });

  test('links each of the latest initiatives of the deputy to its own page', async ({ page }) => {
    await mockDeputyPageApi(page);
    await page.goto(`/deputado/${DEPUTY_ID}`);

    const list = page.getByTestId('deputy-initiatives');
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await expect(
      list.getByRole('link', { name: 'Regime de apoio às bibliotecas escolares' })
    ).toHaveAttribute('href', '/initiatives/9001/details');
    await expect(
      list.getByRole('link', { name: 'Programa de leitura nas escolas do interior' })
    ).toHaveAttribute('href', '/initiatives/9003/details');
    // A column the record leaves empty is said to be missing.
    await expect(list.getByRole('listitem').nth(1)).toContainText('sem data');
    await expect(list.getByRole('listitem').nth(1)).toContainText('sem dados');
    // The general lists stay in the menu and in the section tabs: the page does not repeat
    // them as «Ver também».
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: 'Ver também' })).toHaveCount(0);
    await expect(main.locator('a[href="/initiatives"]')).toHaveCount(0);
    await expect(main.locator('a[href="/perguntas"]:not(nav a)')).toHaveCount(0);
  });

  test('shows plain "Sem dados" for empty/unmigrated tables and absence message with date only when legislature has synced profiles', async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    // Empty tables (0 profiles in legislature) -> plain "Sem dados" with no date and no false absence claim
    await mockDeputyPageApi(page, 'empty-tables');
    await page.goto(`/deputado/${DEPUTY_ID}`);
    await expect(page.getByTestId('deputy-interests-empty')).toHaveText('Sem dados');
    await expect(page.getByTestId('deputy-interests-absent')).toHaveCount(0);
    await expect(page.getByTestId('deputy-interests-date')).toHaveCount(0);

    // Missing tables (unmigrated) -> plain "Sem dados"
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await mockDeputyPageApi(page, 'missing-tables');
    await page.goto(`/deputado/${DEPUTY_ID}`);
    await expect(page.getByTestId('deputy-interests-empty')).toHaveText('Sem dados');
    await expect(page.getByTestId('deputy-interests-absent')).toHaveCount(0);

    // Populated legislature (340 profiles) where this deputy is absent -> absence sentence with published date
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await mockDeputyPageApi(page, 'absent-with-date');
    await page.goto(`/deputado/${DEPUTY_ID}`);
    await expect(page.getByTestId('deputy-interests-absent')).toContainText(
      'Sem dados: este deputado não consta do ficheiro publicado pelo Parlamento em 29/12/2026.'
    );

    expect(pageErrors).toEqual([]);
  });

  test('shows per-group error with retry when one query fails without dropping other groups', async ({
    page,
  }) => {
    await mockDeputyPageApi(page, 'partial-error');
    await page.goto(`/deputado/${DEPUTY_ID}`);

    const posError = page.getByTestId('interests-group-positions-error');
    await expect(posError).toBeVisible();
    await expect(posError).toContainText('Não foi possível carregar');
    await expect(posError.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();

    await expect(page.getByTestId('interests-group-commissions')).toBeVisible();
  });

  test('explains the biographical register, legal basis, and what this import does not read on /metodologia', async ({
    page,
  }) => {
    await page.goto('/metodologia');
    await expect(
      page.getByRole('heading', {
        level: 3,
        name: 'Registo biográfico: profissão, cargos e órgãos',
      })
    ).toBeVisible();
    const article = page.locator('article.prose');
    await expect(article).toContainText('Lei n.º 52/2019');
    await expect(article).toContainText('Entidade para a Transparência');
    await expect(article).toContainText('não são lidos por esta importação');
    await expect(article).not.toContainText('nunca são guardados nem mostrados');
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no axe violations on /deputado/:deputyId (collapsed and expanded) in ${colorScheme} mode`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockDeputyPageApi(page, 'populated');
      await page.goto(`/deputado/${DEPUTY_ID}`);
      await expect(
        page.getByRole('heading', {
          level: 2,
          name: 'Registo biográfico: profissão, cargos e órgãos',
        })
      ).toBeVisible();

      const collapsed = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(
        collapsed.violations.map(
          ({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);

      await page.getByTestId('interests-group-current-positions').getByRole('button').click();
      await page.getByTestId('interests-group-commissions').getByRole('button').click();
      const expanded = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(
        expanded.violations.map(
          ({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
    });
  }

  test('fits a 390px phone at 200% text without horizontal overflow when expanded', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockDeputyPageApi(page, 'populated');
    await page.goto(`/deputado/${DEPUTY_ID}`);
    await expect(
      page.getByRole('heading', {
        level: 2,
        name: 'Registo biográfico: profissão, cargos e órgãos',
      })
    ).toBeVisible();

    await page.getByTestId('interests-group-current-positions').getByRole('button').click();
    await page.getByTestId('interests-group-commissions').getByRole('button').click();

    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
