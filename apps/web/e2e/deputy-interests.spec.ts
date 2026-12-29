import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const DEPUTY_ID = '00000000-0000-0000-0000-000000008246';

const MOCK_DEPUTY = {
  id: DEPUTY_ID,
  external_id: '8246',
  name: 'Maria Exemplo Silva',
  short_name: 'Maria Exemplo',
  photo_url: null,
  is_active: true,
  mandate_start: '2025-06-03',
  mandate_end: null,
  legislature: 17,
  biography_id: 8246,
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
  biography_source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=8246',
  biography_scraped_at: '2026-12-20T07:00:00Z',
  last_synced_at: '2026-12-29T07:00:00Z',
  deputy_source_url: null,
  deputy_source_type: 'api',
  deputy_source_name: 'Parliament API',
};

const MOCK_PROFILE = {
  id: '00000000-0000-0000-0000-000000009001',
  deputy_id: DEPUTY_ID,
  cadastro_id: 8246,
  legislature: 17,
  profession: 'Economista',
  source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=8246',
  synced_at: '2026-12-29T07:00:00Z',
};

const MOCK_POSITIONS = [
  {
    id: '00000000-0000-0000-0000-000000009101',
    deputy_id: DEPUTY_ID,
    legislature: 17,
    external_id: 44667,
    description: 'Membro da Assembleia Municipal de Lisboa\nConselho diretivo de associação cívica',
    is_former: false,
    sort_order: 1,
    synced_at: '2026-12-29T07:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000009102',
    deputy_id: DEPUTY_ID,
    legislature: 17,
    external_id: 44668,
    description: 'Docente universitária em regime de tempo parcial',
    is_former: true,
    sort_order: 1,
    synced_at: '2026-12-29T07:00:00Z',
  },
];

const MOCK_ORGANS = [
  {
    id: '00000000-0000-0000-0000-000000009201',
    deputy_id: DEPUTY_ID,
    legislature: 17,
    organ_type: 'commission',
    organ_external_id: 8454,
    organ_acronym: 'CEC',
    organ_name: 'Comissão de Educação e Ciência',
    membership_type: 'Efetivo',
    roles: ['Vice-Presidente'],
    synced_at: '2026-12-29T07:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000009202',
    deputy_id: DEPUTY_ID,
    legislature: 17,
    organ_type: 'commission',
    organ_external_id: 8458,
    organ_acronym: 'CCCJD',
    organ_name: 'Comissão de Cultura, Comunicação, Juventude e Desporto',
    membership_type: 'Suplente',
    roles: [],
    synced_at: '2026-12-29T07:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000009203',
    deputy_id: DEPUTY_ID,
    legislature: 17,
    organ_type: 'working_group',
    organ_external_id: 8471,
    organ_acronym: 'GT-RECD',
    organ_name: 'Grupo de Trabalho - Revisão do Estatuto da Carreira Docente',
    membership_type: 'Efetivo',
    roles: ['Coordenador'],
    synced_at: '2026-12-29T07:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000009204',
    deputy_id: DEPUTY_ID,
    legislature: 17,
    organ_type: 'subcommission',
    organ_external_id: 8475,
    organ_acronym: 'SIND',
    organ_name: 'Subcomissão para a Igualdade e Não Discriminação',
    membership_type: 'Efetivo',
    roles: [],
    synced_at: '2026-12-29T07:00:00Z',
  },
];

async function mockDeputyPageApi(
  page: Page,
  mode: 'populated' | 'empty' | 'missing-tables' = 'populated'
) {
  await page.route('**/rest/v1/deputy_details*', async (route) => {
    const accept = route.request().headers().accept ?? '';
    if (accept.includes('application/vnd.pgrst.object+json')) {
      await route.fulfill({ status: 200, contentType: 'application/json', json: MOCK_DEPUTY });
    } else {
      await route.fulfill({ status: 200, contentType: 'application/json', json: [MOCK_DEPUTY] });
    }
  });

  await page.route('**/rest/v1/deputy_roles*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
  });
  await page.route('**/rest/v1/deputy_party_history*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
  });
  await page.route('**/rest/v1/deputy_status_history*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
  });
  await page.route('**/rest/v1/plenary_attendance*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
  });
  await page.route('**/rest/v1/party_votes*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
  });
  await page.route('**/rest/v1/sync_state*', async (route) => {
    const url = new URL(route.request().url());
    const accept = route.request().headers().accept ?? '';
    const isSingle = accept.includes('application/vnd.pgrst.object+json');
    if (url.searchParams.get('dataset') === 'eq.registo_biografico') {
      if (mode === 'populated') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: isSingle
            ? { last_synced_at: '2026-12-29T07:00:00Z' }
            : [{ last_synced_at: '2026-12-29T07:00:00Z' }],
        });
      } else {
        await route.fulfill({
          status: isSingle ? 406 : 200,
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
    const accept = route.request().headers().accept ?? '';
    const isSingle = accept.includes('application/vnd.pgrst.object+json');
    if (mode === 'empty') {
      await route.fulfill({
        status: isSingle ? 406 : 200,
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
      json: mode === 'populated' ? MOCK_ORGANS : [],
    });
  });
}

test.describe('Deputy declared interests section (/deputado/:deputyId)', () => {
  test('renders collapsed groups with counts, expands via keyboard and click, and avoids duplicating Biografia', async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await mockDeputyPageApi(page, 'populated');
    await page.goto(`/deputado/${DEPUTY_ID}`);

    await expect(page.getByRole('heading', { level: 1, name: 'Maria Exemplo' })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Registo de interesses e cargos' })
    ).toBeVisible();
    await expect(page.getByTestId('deputy-declared-profession')).toHaveText('Economista');
    await expect(page.getByTestId('deputy-interests-date')).toContainText('29/12/2026');

    // Legacy scraped Biografia heading must not duplicate structured positions
    await expect(page.getByRole('heading', { level: 2, name: 'Biografia' })).toHaveCount(0);

    // Groups start collapsed
    const currentGroup = page.getByTestId('interests-group-current-positions');
    const currentToggle = currentGroup.getByRole('button');
    await expect(currentToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(currentToggle).toContainText('Cargos e funções atuais');
    await expect(currentToggle).toContainText('1');

    // Expand via keyboard
    await currentToggle.focus();
    await page.keyboard.press('Enter');
    await expect(currentToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(currentGroup).toContainText('Membro da Assembleia Municipal de Lisboa');
    await expect(currentGroup).toContainText('Cargo ou função atual');

    // Expand committees via click
    const commGroup = page.getByTestId('interests-group-commissions');
    await commGroup.getByRole('button').click();
    await expect(commGroup).toContainText('Comissão de Educação e Ciência');
    await expect(commGroup).toContainText('Efetivo · Vice-Presidente');

    // Disclaimer and official source link
    const section = page.getByTestId('deputy-interests-section');
    await expect(section).toContainText(
      'Mostrado tal como declarado no registo oficial da Assembleia da República; pode estar desatualizado.'
    );
    await expect(section.getByRole('link', { name: /Fonte: parlamento\.pt/ })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=8246'
    );

    expect(pageErrors).toEqual([]);
  });

  for (const mode of ['empty', 'missing-tables'] as const) {
    test(`shows "sem dados" without crashing when interests tables are ${mode}`, async ({
      page,
    }) => {
      const pageErrors: Error[] = [];
      page.on('pageerror', (err) => pageErrors.push(err));

      await mockDeputyPageApi(page, mode);
      await page.goto(`/deputado/${DEPUTY_ID}`);

      await expect(page.getByRole('heading', { level: 1, name: 'Maria Exemplo' })).toBeVisible();
      await expect(page.getByTestId('deputy-interests-empty')).toContainText('sem dados');
      await expect(page.getByTestId('deputy-interests-date')).toContainText(
        'Data dos dados: sem dados'
      );
      expect(pageErrors).toEqual([]);
    });
  }

  test('explains the register, legal basis, and exclusions on /metodologia', async ({ page }) => {
    await page.goto('/metodologia');
    await expect(
      page.getByRole('heading', { level: 3, name: 'Registo de interesses e cargos' })
    ).toBeVisible();
    await expect(page.locator('article.prose')).toContainText('Lei n.º 52/2019');
    await expect(page.locator('article.prose')).toContainText('Entidade para a Transparência');
    await expect(page.locator('article.prose')).toContainText('data de nascimento');
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no axe violations on /deputado/:deputyId (collapsed and expanded) in ${colorScheme} mode`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockDeputyPageApi(page, 'populated');
      await page.goto(`/deputado/${DEPUTY_ID}`);
      await expect(
        page.getByRole('heading', { level: 2, name: 'Registo de interesses e cargos' })
      ).toBeVisible();

      // Check collapsed state
      const collapsed = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(
        collapsed.violations.map(
          ({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);

      // Expand groups and re-check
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
      page.getByRole('heading', { level: 2, name: 'Registo de interesses e cargos' })
    ).toBeVisible();

    await page.getByTestId('interests-group-current-positions').getByRole('button').click();
    await page.getByTestId('interests-group-commissions').getByRole('button').click();

    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
