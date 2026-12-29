import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const MOCK_ADDRESSEE_ROWS = [
  {
    id: 'addr-1',
    question_id: 'q-1',
    addressee_index: 0,
    entity_name: 'Ministra do Ambiente e Energia',
    sent_at: '2026-10-01',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    is_resent: false,
    resent_at: null,
    is_returned: false,
    is_withdrawn: false,
    answered_at: '2026-10-29',
    answer_entity: 'Ministra do Ambiente e Energia',
    answer_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?fich=resposta-1.pdf',
    answer_count: 1,
    updated_at: '2026-12-29T07:00:00Z',
    question: {
      id: 'q-1',
      external_id: '187797',
      number: '50',
      legislature: 17,
      legislature_roman: 'XVII',
      session: 1,
      question_type: 'Pergunta',
      req_type: 'AC',
      subject: 'Qualidade da água nas bacias hidrográficas do Sul',
      submitted_at: '2026-09-30',
      sent_at: '2026-10-01',
      document_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?fich=pergunta-1.pdf',
      official_url:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797',
      updated_at: '2026-12-29T07:00:00Z',
      authors: [
        {
          id: 'aut-1',
          question_id: 'q-1',
          deputy_id: 'dep-1',
          cadastro_id: 5001,
          author_name: 'Ana Costa',
          party_acronym: 'PS',
          author_order: 0,
        },
      ],
    },
  },
  {
    id: 'addr-2',
    question_id: 'q-2',
    addressee_index: 0,
    entity_name: 'Ministra da Saúde',
    sent_at: '2026-07-10',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    is_resent: false,
    resent_at: null,
    is_returned: false,
    is_withdrawn: false,
    answered_at: null,
    answer_entity: null,
    answer_url: null,
    answer_count: 0,
    updated_at: '2026-12-29T07:00:00Z',
    question: {
      id: 'q-2',
      external_id: '200002',
      number: '80',
      legislature: 17,
      legislature_roman: 'XVII',
      session: 1,
      question_type: 'Pergunta',
      req_type: 'AC',
      subject: 'Tempo de espera nas urgências de Évora',
      submitted_at: '2026-07-09',
      sent_at: '2026-07-10',
      document_url: null,
      official_url:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=200002',
      updated_at: '2026-12-29T07:00:00Z',
      authors: [
        {
          id: 'aut-2',
          question_id: 'q-2',
          deputy_id: 'dep-2',
          cadastro_id: 5002,
          author_name: 'João Silva',
          party_acronym: 'IL',
          author_order: 0,
        },
      ],
    },
  },
  {
    id: 'addr-3',
    question_id: 'q-3',
    addressee_index: 0,
    entity_name: 'Ministro das Infraestruturas e Habitação',
    sent_at: new Date().toISOString().slice(0, 10),
    is_extended: false,
    extended_at: null,
    extension_days: null,
    is_resent: false,
    resent_at: null,
    is_returned: false,
    is_withdrawn: false,
    answered_at: null,
    answer_entity: null,
    answer_url: null,
    answer_count: 0,
    updated_at: '2026-12-29T07:00:00Z',
    question: {
      id: 'q-3',
      external_id: '200003',
      number: '140',
      legislature: 17,
      legislature_roman: 'XVII',
      session: 1,
      question_type: 'Pergunta',
      req_type: 'AC',
      subject: 'Manutenção ferroviária na linha do Oeste',
      submitted_at: new Date().toISOString().slice(0, 10),
      sent_at: new Date().toISOString().slice(0, 10),
      document_url: null,
      official_url:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=200003',
      updated_at: '2026-12-29T07:00:00Z',
      authors: [
        {
          id: 'aut-3',
          question_id: 'q-3',
          deputy_id: 'dep-1',
          cadastro_id: 5001,
          author_name: 'Ana Costa',
          party_acronym: 'PS',
          author_order: 0,
        },
      ],
    },
  },
];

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
  await page.route('**/rest/v1/sync_state*', (route) => {
    const url = route.request().url();
    if (url.includes('requerimentos')) {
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
  test('shows summary by ministry, URL-synced filters, official links, and counting rules', async ({
    page,
  }) => {
    await mockCommonRoutes(page);
    await page.route('**/rest/v1/government_question_addressees*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_ADDRESSEE_ROWS),
      })
    );

    await page.goto('/perguntas');
    await expect(
      page.getByRole('heading', { name: 'Perguntas ao Governo', level: 1 })
    ).toBeVisible();

    // Ministry summary table starts alphabetically
    const table = page.getByRole('table');
    const firstRowHeader = table.locator('tbody tr th').first();
    await expect(firstRowHeader).toHaveText('Ministra da Saúde');

    // Re-sorting by Respondidas changes order
    await table.getByRole('button', { name: 'Respondidas' }).click();
    await expect(table.locator('tbody tr th').first()).toHaveText('Ministra do Ambiente e Energia');

    // URL-synced state filter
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

    // Clear filters and test accent-insensitive search without losing focus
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
    await expect(
      page.getByRole('heading', { name: 'Como estes números são contados' })
    ).toBeVisible();

    await expectNoViolations(page);
  });

  test('shows sem dados without crashing when database tables are missing', async ({ page }) => {
    await mockCommonRoutes(page);
    await page.route('**/rest/v1/government_question_addressees*', (route) =>
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'PGRST205',
          message:
            "Could not find the table 'public.government_question_addressees' in the schema cache",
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

  test('renders Perguntas ao Governo block on a deputy page', async ({ page }) => {
    await mockCommonRoutes(page);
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
    await page.route('**/rest/v1/government_question_authors*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            question: {
              ...MOCK_ADDRESSEE_ROWS[0].question,
              addressees: [
                {
                  id: MOCK_ADDRESSEE_ROWS[0].id,
                  question_id: MOCK_ADDRESSEE_ROWS[0].question_id,
                  addressee_index: 0,
                  entity_name: MOCK_ADDRESSEE_ROWS[0].entity_name,
                  sent_at: MOCK_ADDRESSEE_ROWS[0].sent_at,
                  is_extended: false,
                  extended_at: null,
                  extension_days: null,
                  is_resent: false,
                  resent_at: null,
                  is_returned: false,
                  is_withdrawn: false,
                  answered_at: MOCK_ADDRESSEE_ROWS[0].answered_at,
                  answer_entity: MOCK_ADDRESSEE_ROWS[0].answer_entity,
                  answer_url: MOCK_ADDRESSEE_ROWS[0].answer_url,
                  answer_count: 1,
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

    await expectNoViolations(page);
  });

  test('fits a 390px phone screen at 200% text size in light and dark modes', async ({ page }) => {
    await mockCommonRoutes(page);
    await page.route('**/rest/v1/government_question_addressees*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_ADDRESSEE_ROWS),
      })
    );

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
  });
});
