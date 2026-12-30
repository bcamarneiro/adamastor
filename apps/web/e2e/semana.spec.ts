import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const SYNCED_AT = '2026-12-29T07:00:00Z';

const DISTRICT_LISBOA = {
  id: 'dist-lisboa',
  name: 'Lisboa',
  slug: 'lisboa',
  deputies: [
    {
      id: 'dep-2',
      name: 'Carlos Pereira',
      short_name: 'Carlos Pereira',
      is_active: true,
      legislature: 17,
      parties: { acronym: 'PSD', color: '#FF6600' },
    },
    {
      id: 'dep-1',
      name: 'Ana Ferreira',
      short_name: 'Ana Ferreira',
      is_active: true,
      legislature: 17,
      parties: { acronym: 'PS', color: '#FF66B2' },
    },
    {
      id: 'dep-3',
      name: 'Inês Rocha',
      short_name: 'Inês Rocha',
      is_active: true,
      legislature: 17,
      parties: { acronym: 'IL', color: '#00AEEF' },
    },
  ],
};

// 6 votes in 2026-W51 (Mon 2026-12-14 .. Sun 2026-12-20) to verify the 5-vote cap and neutral rule:
// law proposals first, then newest, then official id ascending.
const VOTES_W51 = [
  {
    external_id: 'V-506',
    initiative_id: 'ini-v6',
    session_number: 24,
    voted_at: '2026-12-18',
    result: 'rejected',
    is_unanimous: false,
    parties_favor: ['BE', 'PCP'],
    parties_against: ['PSD', 'PS', 'CH', 'IL'],
    parties_abstain: ['L'],
    initiatives: {
      external_id: 'INI-V6',
      number: '206/XVII',
      type: 'Projeto de Resolução',
      type_desc: null,
      title: 'Resolução sexta-feira B',
      status: 'Votação na generalidade',
    },
  },
  {
    external_id: 'V-505',
    initiative_id: 'ini-v5',
    session_number: 24,
    voted_at: '2026-12-18',
    result: 'approved',
    is_unanimous: false,
    parties_favor: ['PSD', 'PS', 'IL'],
    parties_against: ['CH'],
    parties_abstain: ['BE', 'PCP', 'L'],
    initiatives: {
      external_id: 'INI-V5',
      number: '205/XVII',
      type: 'Projeto de Resolução',
      type_desc: null,
      title: 'Resolução sexta-feira A',
      status: 'Votação na generalidade',
    },
  },
  {
    external_id: 'V-504',
    initiative_id: 'ini-v4',
    session_number: 23,
    voted_at: '2026-12-17',
    result: 'approved',
    is_unanimous: false,
    parties_favor: ['PSD', 'PS', 'L'],
    parties_against: ['CH'],
    parties_abstain: ['IL'],
    initiatives: {
      external_id: 'INI-V4',
      number: '204/XVII',
      type: 'Proposta de Lei',
      type_desc: null,
      title: 'Lei quinta-feira B',
      status: 'Votação final global',
    },
  },
  {
    external_id: 'V-503',
    initiative_id: 'ini-v3',
    session_number: 23,
    voted_at: '2026-12-17',
    result: 'approved',
    is_unanimous: true,
    parties_favor: ['PSD', 'PS', 'CH', 'IL', 'L', 'BE', 'PCP'],
    parties_against: [],
    parties_abstain: [],
    initiatives: {
      external_id: 'INI-V3',
      number: '203/XVII',
      type: 'Projeto de Lei',
      type_desc: null,
      title: 'Lei quinta-feira A',
      status: 'Votação final global',
    },
  },
  {
    external_id: 'V-502',
    initiative_id: 'ini-v2',
    session_number: 22,
    voted_at: '2026-12-16',
    result: 'approved',
    is_unanimous: false,
    parties_favor: ['PSD', 'IL'],
    parties_against: ['PS', 'BE', 'PCP'],
    parties_abstain: ['CH', 'L'],
    initiatives: {
      external_id: 'INI-V2',
      number: '202/XVII',
      type: 'Projeto de Lei',
      type_desc: null,
      title: 'Lei quarta-feira',
      status: 'Votação final global',
    },
  },
  {
    external_id: 'V-501',
    initiative_id: 'ini-v1',
    session_number: 21,
    voted_at: '2026-12-15',
    result: 'rejected',
    is_unanimous: false,
    parties_favor: ['L'],
    parties_against: ['PSD', 'PS'],
    parties_abstain: ['IL'],
    initiatives: {
      external_id: 'INI-V1',
      number: '201/XVII',
      type: 'Projeto de Resolução',
      type_desc: null,
      title: 'Votação excluída pelo limite de cinco',
      status: 'Votação na generalidade',
    },
  },
];

const INITIATIVES_W51 = [
  {
    external_id: 'INI-L2',
    title: 'Zonas escolares com redução de tráfego',
    number: '310',
    type: 'Projeto de Lei',
    type_desc: null,
    status: 'Entrada',
    submitted_at: '2026-12-17',
    initiative_authors: [{ deputy_id: 'dep-2' }],
  },
  {
    external_id: 'INI-L1',
    title: 'Apoio ao passe ferroviário regional',
    number: '309',
    type: 'Projeto de Lei',
    type_desc: null,
    status: 'Entrada',
    submitted_at: '2026-12-16',
    initiative_authors: [{ deputy_id: 'dep-1' }],
  },
];

const QUESTIONS_W51 = [
  {
    id: 'q-101',
    external_id: 'Q-101',
    number: '78',
    legislature_roman: 'XVII',
    session: 1,
    subject: 'Atrasos nos centros de saúde da área metropolitana',
    sent_at: '2026-12-17',
    official_url: 'https://www.parlamento.pt/Pergunta/Q-101',
    government_question_authors: [{ deputy_id: 'dep-1' }],
    government_question_addressees: [
      { entity_name: 'Ministério da Saúde', is_returned: false, is_withdrawn: false },
    ],
  },
];

const AGENDA_W52 = [
  {
    external_id: 901,
    event_date: '2026-12-22',
    end_date: null,
    start_time: '15:00:00',
    end_time: '19:00:00',
    all_day: false,
    post_plenary: false,
    title: 'Reunião Plenária',
    subtitle: 'Debate sobre transportes públicos',
    event_type: 'plenary',
    section: 'Plenário',
    committee: null,
    location: 'Sala das Sessões',
    meeting_number: '31',
    official_url: 'https://agenda.parlamento.pt/901',
    summary_excerpt: null,
    has_more_summary: false,
    initiative_external_ids: [],
    legislature: 'XVII',
    order_value: 1,
  },
  {
    external_id: 902,
    event_date: '2026-12-23',
    end_date: null,
    start_time: '10:00:00',
    end_time: '12:00:00',
    all_day: false,
    post_plenary: false,
    title: 'Audição da Comissão de Economia',
    subtitle: null,
    event_type: 'committee',
    section: 'Comissões',
    committee: 'Comissão de Economia',
    location: 'Sala 4',
    meeting_number: '12',
    official_url: 'https://agenda.parlamento.pt/902',
    summary_excerpt: null,
    has_more_summary: false,
    initiative_external_ids: [],
    legislature: 'XVII',
    order_value: 2,
  },
];

function dateRangeFromParams(url: URL, column: string): { from: string | null; to: string | null } {
  const values = url.searchParams.getAll(column);
  let from: string | null = null;
  let to: string | null = null;
  for (const val of values) {
    if (val.startsWith('gte.')) from = val.slice(4);
    if (val.startsWith('lte.')) to = val.slice(4);
  }
  return { from, to };
}

async function mockWeekBackend(page: Page) {
  // A fixed day, so the coming agenda is always the week of the mocked events.
  await page.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
  const restCalls: string[] = [];

  await page.route('**/rest/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const table = url.pathname.replace(/^.*\/rest\/v1\//, '');
    restCalls.push(`${table}${url.search}`);

    if (table === 'sync_state') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: [{ last_synced_at: SYNCED_AT }],
      });
      return;
    }

    if (table === 'districts') {
      const slug = url.searchParams.get('slug');
      if (slug === 'eq.lisboa') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: [DISTRICT_LISBOA],
        });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
      return;
    }

    if (table === 'district_stats') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: [
          {
            id: 'dist-lisboa',
            name: 'Lisboa',
            seat_count: 48,
            active_deputies: 48,
            avg_attendance_rate: 85,
          },
          {
            id: 'dist-porto',
            name: 'Porto',
            seat_count: 40,
            active_deputies: 40,
            avg_attendance_rate: 84,
          },
        ],
      });
      return;
    }

    if (table === 'deputy_details') {
      await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
      return;
    }

    if (table === 'party_votes') {
      const { from, to } = dateRangeFromParams(url, 'voted_at');
      const rows =
        from && to ? VOTES_W51.filter((v) => v.voted_at >= from && v.voted_at <= to) : VOTES_W51;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Content-Range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` },
        json: rows,
      });
      return;
    }

    if (table === 'initiatives') {
      const { from, to } = dateRangeFromParams(url, 'submitted_at');
      const rows =
        from && to
          ? INITIATIVES_W51.filter((i) => i.submitted_at >= from && i.submitted_at <= to)
          : [];
      await route.fulfill({ status: 200, contentType: 'application/json', json: rows });
      return;
    }

    if (table === 'government_questions') {
      const { from, to } = dateRangeFromParams(url, 'sent_at');
      const rows =
        from && to ? QUESTIONS_W51.filter((q) => q.sent_at >= from && q.sent_at <= to) : [];
      await route.fulfill({ status: 200, contentType: 'application/json', json: rows });
      return;
    }

    if (table === 'agenda_events') {
      const { from, to } = dateRangeFromParams(url, 'event_date');
      const rows =
        from && to ? AGENDA_W52.filter((e) => e.event_date >= from && e.event_date <= to) : [];
      await route.fulfill({ status: 200, contentType: 'application/json', json: rows });
      return;
    }

    await route.fulfill({ status: 200, contentType: 'application/json', json: [] });
  });

  return restCalls;
}

async function expectNoA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`)
  ).toEqual([]);
}

test.describe('A tua semana (/semana and /semana/:districtSlug)', () => {
  test('shows the district chooser on /semana without a saved district and loads digest after choosing', async ({
    page,
  }) => {
    await mockWeekBackend(page);
    await page.goto('/semana');

    await expect(page.getByRole('heading', { level: 1, name: 'A tua semana' })).toBeVisible();
    await expect(page.getByLabel('O teu código postal')).toBeVisible();

    await page.getByLabel('Ou escolhe o círculo na lista').selectOption('lisboa');
    await page.getByRole('button', { name: 'Escolher' }).click();

    await expect(
      page.getByRole('heading', { level: 1, name: 'A tua semana — Lisboa' })
    ).toBeVisible();
    await expect(
      page.getByText('A ligação partilhada inclui o círculo (Lisboa), sem código postal.')
    ).toBeVisible();
  });

  test('renders votes in neutral rule order, alphabetical district activity, coming agenda, and stays within 6 queries', async ({
    page,
  }) => {
    const restCalls = await mockWeekBackend(page);
    await page.goto('/semana/lisboa');
    await page.waitForLoadState('networkidle');

    // At most 6 queries for the entire page (including sync_state).
    expect(restCalls.length).toBeLessThanOrEqual(6);

    // 5 votes max, in neutral rule order: law proposals first, then newest, ties by official id.
    const voteHeadings = await page
      .getByTestId('week-votes-list')
      .getByRole('heading', { level: 3 })
      .allTextContents();
    expect(voteHeadings).toEqual([
      'Lei quinta-feira A',
      'Lei quinta-feira B',
      'Lei quarta-feira',
      'Resolução sexta-feira A',
      'Resolução sexta-feira B',
    ]);
    await expect(page.getByText('Votação excluída pelo limite de cinco')).toHaveCount(0);

    // Group-vote rule is stated once on the page.
    await expect(page.getByText(/As votações são registadas por grupo parlamentar/i)).toHaveCount(
      1
    );

    // District deputies are listed in alphabetical order (Ana Ferreira before Carlos Pereira; Inês Rocha omitted).
    const deputyHeadings = await page
      .getByTestId('week-activity-list')
      .getByRole('heading', { level: 3 })
      .allTextContents();
    expect(deputyHeadings).toEqual(['Ana Ferreira', 'Carlos Pereira']);
    await expect(
      page.getByRole('link', { name: 'Apoio ao passe ferroviário regional' })
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Atrasos nos centros de saúde da área metropolitana' })
    ).toBeVisible();

    // Coming week agenda (2026-W52) appears last.
    await expect(page.getByTestId('week-agenda-list')).toContainText(
      'Reunião Plenária — Debate sobre transportes públicos'
    );
    await expect(page.getByTestId('week-agenda-list')).toContainText(
      'Audição da Comissão de Economia'
    );
  });

  test('navigates previous/next week via ?semana=, shows empty states with data date, and survives address reload', async ({
    page,
  }) => {
    await mockWeekBackend(page);
    await page.goto('/semana/lisboa');
    await expect(page.getByTestId('week-range-label')).toContainText('2026-W51');

    // Step to previous week (2026-W50) — no records in mock -> plain empty states with data date.
    await page.getByRole('link', { name: /Semana anterior/ }).click();
    await expect(page).toHaveURL(/\/semana\/lisboa\?semana=2026-W50$/);
    await expect(page.getByTestId('week-votes-empty')).toContainText(
      'Dados verificados a 29 de dezembro de 2026'
    );
    await expect(page.getByTestId('week-activity-empty')).toContainText(
      'Dados verificados a 29 de dezembro de 2026'
    );

    // Reload the address directly and confirm the exact week stays loaded.
    await page.reload();
    await expect(page).toHaveURL(/\/semana\/lisboa\?semana=2026-W50$/);
    await expect(page.getByTestId('week-range-label')).toContainText('2026-W50');
    await expect(page.getByTestId('week-votes-empty')).toBeVisible();

    // Step forward back to 2026-W51 and verify records return.
    await page.getByRole('link', { name: /Semana seguinte/ }).click();
    await expect(page).toHaveURL(/\/semana\/lisboa\?semana=2026-W51$/);
    await expect(page.getByTestId('week-votes-list')).toBeVisible();
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    for (const width of [1280, 390] as const) {
      test(`passes WCAG 2.2 AA at ${width}px in ${colorScheme} theme`, async ({ page }) => {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await page.setViewportSize({ width, height: 844 });
        await mockWeekBackend(page);

        await page.goto('/semana/lisboa?semana=2026-W51');
        await page.waitForLoadState('networkidle');
        await expect(page.getByTestId('week-votes-list')).toBeVisible();
        await expectNoA11yViolations(page);
      });
    }
  }

  test('fits 390px with text at 200% without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockWeekBackend(page);

    await page.goto('/semana/lisboa?semana=2026-W51');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('week-votes-list')).toBeVisible();

    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
