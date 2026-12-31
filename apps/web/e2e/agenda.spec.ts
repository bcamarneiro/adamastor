import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

interface MockAgendaEvent {
  external_id: number;
  event_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  all_day: boolean;
  post_plenary: boolean;
  title: string;
  subtitle: string | null;
  event_type: 'plenary' | 'committee' | 'other';
  section: string | null;
  committee: string | null;
  location: string | null;
  meeting_number: string | null;
  official_url: string | null;
  summary_excerpt: string | null;
  has_more_summary: boolean;
  summary: string | null;
  initiative_external_ids: string[];
  legislature: string | null;
  order_value: number;
}

function todayLisbonIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Lisbon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${String(dt.getUTCFullYear()).padStart(4, '0')}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function currentWeekBounds(todayIso: string): { monday: string; sunday: string } {
  const [y, m, d] = todayIso.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  const monday = addDays(todayIso, -daysSinceMonday);
  return { monday, sunday: addDays(monday, 6) };
}

function buildMockAgenda(): MockAgendaEvent[] {
  const today = todayLisbonIso();
  const { monday, sunday } = currentWeekBounds(today);
  // Keep day1 inside the current Mon-Sun week (today itself)
  const day1 = today;
  const nextWeekDay = addDays(sunday, 3);
  // Always in the previous week, so the week .ics never picks it up (today - 3 did, Thu to Sun)
  const pastDay = addDays(monday, -1);

  const longFullSummary =
    'ORDEM DO DIA; 1 - Debate sobre habitação pública, com votação na generalidade.\n2 - Apreciação de medidas de eficiência energética nos edifícios públicos.\n3 - Votações regimentais no encerramento da sessão plenária.';

  return [
    {
      external_id: 49042,
      event_date: day1,
      end_date: day1,
      start_time: '11:00:00',
      end_time: null,
      all_day: false,
      post_plenary: false,
      title: 'Comissão de Defesa Nacional',
      subtitle: 'Reunião n.º 19',
      event_type: 'committee',
      section: 'Comissões Parlamentares',
      committee: 'Comissão de Defesa Nacional',
      location: null, // Intentionally null to verify .ics does NOT invent LOCATION
      meeting_number: '19',
      official_url: 'https://www.parlamento.pt/sites/com/XVIILeg/3CDN/Paginas/default.aspx',
      summary_excerpt: 'Discussão e votação do relatório sobre a Proposta de Resolução.',
      has_more_summary: false,
      summary: 'Discussão e votação do relatório sobre a Proposta de Resolução.',
      initiative_external_ids: ['377509'],
      legislature: 'XVII',
      order_value: 0,
    },
    {
      external_id: 49031,
      event_date: day1,
      end_date: day1,
      start_time: '10:30:00',
      end_time: null,
      all_day: false,
      post_plenary: false,
      title: 'Conferência de Líderes',
      subtitle: 'Reunião n.º 25',
      event_type: 'other',
      section: 'Conferência de Líderes',
      committee: null,
      location: 'Sala 7',
      meeting_number: '25',
      official_url: null,
      summary_excerpt: 'Fixação da ordem de trabalhos das sessões seguintes.',
      has_more_summary: false,
      summary: 'Fixação da ordem de trabalhos das sessões seguintes.',
      initiative_external_ids: [],
      legislature: 'XVII',
      order_value: 0,
    },
    {
      external_id: 49025,
      event_date: day1,
      end_date: day1,
      start_time: '15:00:00',
      end_time: null,
      all_day: false,
      post_plenary: false,
      title: 'Plenário',
      subtitle: 'Reunião n.º 32',
      event_type: 'plenary',
      section: 'Plenário',
      committee: null,
      location: 'Plenário',
      meeting_number: '32',
      official_url: null,
      summary_excerpt: 'ORDEM DO DIA; 1 - Debate sobre habitação pública…',
      has_more_summary: true,
      summary: longFullSummary,
      initiative_external_ids: ['377454'],
      legislature: 'XVII',
      order_value: 0,
    },
    {
      external_id: 49026,
      event_date: nextWeekDay,
      end_date: nextWeekDay,
      start_time: '10:00:00',
      end_time: null,
      all_day: false,
      post_plenary: false,
      title: 'Plenário',
      subtitle: 'Reunião n.º 33',
      event_type: 'plenary',
      section: 'Plenário',
      committee: null,
      location: 'Plenário',
      meeting_number: '33',
      official_url: null,
      summary_excerpt: 'Debate setorial sobre transportes públicos.',
      has_more_summary: false,
      summary: 'Debate setorial sobre transportes públicos.',
      initiative_external_ids: [],
      legislature: 'XVII',
      order_value: 0,
    },
    {
      external_id: 49010,
      event_date: pastDay,
      end_date: pastDay,
      start_time: '14:30:00',
      end_time: '17:00:00',
      all_day: false,
      post_plenary: false,
      title: 'Comissão de Saúde',
      subtitle: 'Reunião n.º 70',
      event_type: 'committee',
      section: 'Comissões Parlamentares',
      committee: 'Comissão de Saúde',
      location: 'Sala 2',
      meeting_number: '70',
      official_url: 'https://www.parlamento.pt/sites/com/XVIILeg/9CS/Paginas/default.aspx',
      summary_excerpt: 'Audição sobre cuidados de saúde primários.',
      has_more_summary: false,
      summary: 'Audição sobre cuidados de saúde primários.',
      initiative_external_ids: [],
      legislature: 'XVII',
      order_value: 0,
    },
  ];
}

interface MockOptions {
  events?: MockAgendaEvent[];
  missingTable?: boolean;
  staleAgendaFile?: boolean;
  staleAgendaSync?: boolean;
  noAgendaSyncRow?: boolean;
  failWeekExport?: boolean;
}

async function mockAgendaBackend(page: Page, options: MockOptions = {}) {
  // The static e2e server answers Vercel's script URLs with index.html.
  await page.route('**/_vercel/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '' })
  );
  const allEvents = options.events ?? buildMockAgenda();
  const now = new Date();
  const staleFileChangedAt = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString();
  const staleSyncedAt = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString();
  const freshChangedAt = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString();

  await page.route('**/rest/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const accept = route.request().headers().accept ?? '';

    if (path.endsWith('/sync_state')) {
      const datasetFilter = url.searchParams.get('dataset');
      if (datasetFilter === 'eq.agenda') {
        if (options.noAgendaSyncRow) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(accept.includes('vnd.pgrst.object') ? null : []),
          });
          return;
        }
        const row = {
          last_synced_at: options.staleAgendaSync ? staleSyncedAt : now.toISOString(),
          last_changed_at: options.staleAgendaFile ? staleFileChangedAt : freshChangedAt,
        };
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(accept.includes('vnd.pgrst.object') ? row : [row]),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{ last_synced_at: now.toISOString() }]),
      });
      return;
    }

    if (path.endsWith('/agenda_committees')) {
      if (options.missingTable) {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'PGRST205',
            message: "Could not find the table 'public.agenda_committees' in the schema cache",
          }),
        });
        return;
      }
      const unique = [
        ...new Set(allEvents.map((e) => e.committee).filter((c): c is string => Boolean(c))),
      ].sort();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(unique.map((committee) => ({ committee }))),
      });
      return;
    }

    if (path.endsWith('/agenda_events')) {
      if (options.missingTable) {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'PGRST205',
            message: "Could not find the table 'public.agenda_events' in the schema cache",
          }),
        });
        return;
      }

      const selectParam = url.searchParams.get('select') ?? '';
      const preferHeader = route.request().headers().prefer ?? '';
      const method = route.request().method();

      // Simulate week export failure when requested (GET with count=exact, not HEAD existence check)
      if (options.failWeekExport && method === 'GET' && preferHeader.includes('count=exact')) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Simulated export failure' }),
        });
        return;
      }

      // Cheap HEAD count query (used by ThisWeekInParliament for current-legislature existence check)
      if (method === 'HEAD') {
        let matched = [...allEvents];
        const legParam = url.searchParams.get('legislature');
        if (legParam?.startsWith('eq.')) {
          matched = matched.filter((e) => e.legislature === legParam.slice(3));
        }
        await route.fulfill({
          status: 200,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-expose-headers': 'content-range',
            'content-range':
              matched.length > 0 ? `0-${matched.length - 1}/${matched.length}` : '*/0',
          },
          body: '',
        });
        return;
      }

      // Single-event on-demand full summary lookup
      const extIdParam = url.searchParams.get('external_id');
      if (selectParam === 'summary' && extIdParam?.startsWith('eq.')) {
        const id = Number(extIdParam.slice(3));
        const found = allEvents.find((e) => e.external_id === id);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(
            accept.includes('vnd.pgrst.object')
              ? { summary: found?.summary ?? null }
              : [{ summary: found?.summary ?? null }]
          ),
        });
        return;
      }

      let filtered = [...allEvents];
      for (const dateParam of url.searchParams.getAll('event_date')) {
        if (dateParam.startsWith('gte.')) {
          filtered = filtered.filter((e) => e.event_date >= dateParam.slice(4));
        } else if (dateParam.startsWith('lte.')) {
          filtered = filtered.filter((e) => e.event_date <= dateParam.slice(4));
        } else if (dateParam.startsWith('gt.')) {
          filtered = filtered.filter((e) => e.event_date > dateParam.slice(3));
        } else if (dateParam.startsWith('lt.')) {
          filtered = filtered.filter((e) => e.event_date < dateParam.slice(3));
        }
      }

      const typeParam = url.searchParams.get('event_type');
      if (typeParam?.startsWith('eq.')) {
        filtered = filtered.filter((e) => e.event_type === typeParam.slice(3));
      }

      const committeeParam = url.searchParams.get('committee');
      if (committeeParam?.startsWith('eq.')) {
        filtered = filtered.filter((e) => e.committee === committeeParam.slice(3));
      }

      const orParam = url.searchParams.get('or');
      if (orParam) {
        const match = /imatch\."([^"]+)"/.exec(orParam);
        if (match) {
          const rx = new RegExp(match[1], 'i');
          filtered = filtered.filter(
            (e) =>
              rx.test(e.title) ||
              rx.test(e.summary ?? '') ||
              rx.test(e.committee ?? '') ||
              rx.test(e.section ?? '')
          );
        }
      }

      const limit = Number(url.searchParams.get('limit') || '30');
      const includeFullSummary = selectParam.split(',').some((c) => c.trim() === 'summary');
      const sliced = filtered.slice(0, limit).map((ev) => {
        if (includeFullSummary) return ev;
        const { summary: _omitted, ...listRow } = ev;
        return listRow;
      });

      const headers: Record<string, string> = {
        'access-control-allow-origin': '*',
      };
      if (preferHeader.includes('count=exact')) {
        headers['access-control-expose-headers'] = 'content-range';
        headers['content-range'] =
          sliced.length > 0 ? `0-${sliced.length - 1}/${filtered.length}` : `*/0`;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers,
        body: JSON.stringify(sliced),
      });
      return;
    }

    if (path.endsWith('/initiatives')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            external_id: '377454',
            type: 'Projeto de Lei',
            number: '850/XVII/2.ª',
            title: 'Repõe isenção temporária de IVA sobre produtos alimentares',
          },
        ]),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });
}

async function expectNoA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`)
  ).toEqual([]);
}

test.describe('Agenda (/agenda)', () => {
  test('groups upcoming events by day with plenary first, expands summary on demand, filters in URL, links initiatives and downloads faithful .ics', async ({
    page,
  }) => {
    await mockAgendaBackend(page);
    await page.goto('/agenda');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { level: 1, name: 'Agenda' })).toBeVisible();

    // First day: Plenary (15:00) before Conferência (10:30) and Comissão (11:00)
    const firstDaySection = page.locator('main section').first();
    const firstDayTitles = await firstDaySection.locator('h3').allTextContents();
    expect(firstDayTitles).toEqual([
      'Plenário',
      'Conferência de Líderes',
      'Comissão de Defesa Nacional',
    ]);

    await expect(firstDaySection.getByText('15:00 (hora de Lisboa)')).toBeVisible();

    // On-demand full summary disclosure ("Mostrar tudo" -> fetches full text)
    await expect(page.getByText(/Votações regimentais no encerramento/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Mostrar tudo' }).click();
    await expect(page.getByText(/Votações regimentais no encerramento/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mostrar menos' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    // Held initiative links to /initiatives/:id/details
    const heldInitiative = page.getByRole('link', {
      name: /Projeto de Lei n\.º 850\/XVII\/2\.ª — Repõe isenção temporária de IVA/,
    });
    await expect(heldInitiative).toHaveAttribute('href', '/initiatives/377454/details');

    // Download single-event .ics for committee with NO location and NO end_time -> must NOT invent DTEND or LOCATION
    const singleDownloadPromise = page.waitForEvent('download');
    await page
      .getByRole('button', { name: 'Guardar no calendário: Comissão de Defesa Nacional' })
      .click();
    const singleDownload = await singleDownloadPromise;
    expect(singleDownload.suggestedFilename()).toBe('agenda-parlamento-49042.ics');
    const singleIcs = await readFile((await singleDownload.path()) ?? '', 'utf8');
    expect(singleIcs).toContain('BEGIN:VCALENDAR');
    expect(singleIcs).toContain('DTSTART;TZID=Europe/Lisbon:');
    expect(singleIcs).not.toContain('DTEND;TZID=Europe/Lisbon:');
    expect(singleIcs).not.toContain('DURATION:');
    expect(singleIcs).not.toContain('\r\nLOCATION:');

    // Download full Mon–Sun week .ics (button label carries explicit dates)
    const weekBtn = page.getByRole('button', { name: /Guardar semana \(.*–.*\) no calendário/ });
    const weekDownloadPromise = page.waitForEvent('download');
    await weekBtn.click();
    const weekDownload = await weekDownloadPromise;
    expect(weekDownload.suggestedFilename()).toMatch(/^agenda-parlamento-semana-/);
    const weekIcs = await readFile((await weekDownload.path()) ?? '', 'utf8');
    expect((weekIcs.match(/BEGIN:VEVENT/g) ?? []).length).toBe(3);

    // Filter by type updates URL and list
    await page.getByRole('button', { name: 'Comissões' }).click();
    await expect(page).toHaveURL(/tipo=comissoes/);
    await expect(
      page.getByRole('heading', { level: 3, name: 'Comissão de Defesa Nacional' })
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Plenário' })).toHaveCount(0);

    // Filter by committee updates URL
    await page
      .getByLabel('Filtrar por comissão ou órgão')
      .selectOption('Comissão de Defesa Nacional');
    await expect(page).toHaveURL(/comissao=/);

    // Search matches full summary even beyond excerpt and keeps focus while typing
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    const searchField = page.getByLabel('Pesquisar na agenda');
    await searchField.pressSequentially('eficiencia', { delay: 50 });
    await expect(page).toHaveURL(/q=eficiencia/);
    await expect(searchField).toBeFocused();
    await expect(page.getByRole('heading', { level: 3, name: 'Plenário' })).toHaveCount(1);

    // Reach past days via "Dias anteriores"
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await page.getByRole('button', { name: 'Dias anteriores' }).click();
    await expect(page).toHaveURL(/vista=anteriores/);
    await expect(page.getByRole('heading', { level: 3, name: 'Comissão de Saúde' })).toBeVisible();
  });

  test('shows error and does not export a partial file when week export query fails', async ({
    page,
  }) => {
    await mockAgendaBackend(page, { failWeekExport: true });
    await page.goto('/agenda');
    await page.waitForLoadState('networkidle');

    let downloadHappened = false;
    page.on('download', () => {
      downloadHappened = true;
    });

    await page.getByRole('button', { name: /Guardar semana \(.*–.*\) no calendário/ }).click();
    await expect(page.getByTestId('agenda-week-export-error')).toBeVisible();
    expect(downloadHappened).toBe(false);
  });

  test('displays stale notice when agenda file is unchanged for more than 7 days', async ({
    page,
  }) => {
    await mockAgendaBackend(page, { staleAgendaFile: true });
    await page.goto('/agenda');
    await page.waitForLoadState('networkidle');

    const notice = page.getByTestId('agenda-stale-notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(/sem alterações há \d+ dias/);
  });

  test('handles empty agenda table cleanly with no crash and passes accessibility', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await mockAgendaBackend(page, { events: [], noAgendaSyncRow: true });
    await page.goto('/agenda');
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('Sem eventos agendados para os próximos dias')).toBeVisible();
    expect(errors).toEqual([]);
    await expectNoA11yViolations(page);
  });

  test('handles missing agenda table cleanly without crashing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await mockAgendaBackend(page, { missingTable: true });
    await page.goto('/agenda');
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('Sem dados de agenda disponíveis')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('landing page "Esta semana no Parlamento" bounds to Mon–Sun week, shows held/past & recess states, and stays hidden on empty table even WITH sync_state row', async ({
    page,
  }) => {
    const today = todayLisbonIso();
    const { monday, sunday } = currentWeekBounds(today);

    // 1) Current week has an upcoming plenary -> shows ONLY this week's plenary (not next week's!)
    await mockAgendaBackend(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { name: 'Esta semana no Parlamento' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver toda a agenda' })).toHaveAttribute(
      'href',
      '/agenda'
    );
    await expect(page.getByText('Plenário — Reunião n.º 32')).toBeVisible();
    // Next week's plenary (Reunião n.º 33) must NOT leak into "Esta semana no Parlamento"
    await expect(page.getByText('Plenário — Reunião n.º 33')).toHaveCount(0);

    // 2) All plenaries of the current Mon–Sun week have ALREADY passed -> shows held plenary + "Não há mais reuniões plenárias esta semana."
    const heldThisWeekDate = monday < today ? monday : today;
    const heldPlenary: MockAgendaEvent = {
      ...buildMockAgenda()[2],
      external_id: 49021,
      event_date: heldThisWeekDate,
      end_date: heldThisWeekDate,
      start_time: '00:01:00',
      end_time: '00:02:00', // Already passed even if today is Monday
      subtitle: 'Reunião n.º 31',
    };
    const nextWeekPlenary: MockAgendaEvent = {
      ...buildMockAgenda()[3],
      event_date: addDays(sunday, 3),
      end_date: addDays(sunday, 3),
    };
    await page.unroute('**/rest/v1/**');
    await mockAgendaBackend(page, { events: [heldPlenary, nextWeekPlenary] });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('Não há mais reuniões plenárias esta semana.')).toBeVisible();
    await expect(page.getByText('Plenário — Reunião n.º 31')).toBeVisible();
    await expect(page.getByText('Já realizada')).toBeVisible();
    await expect(page.getByText(/Próximo plenário:/)).toBeVisible();
    await expect(page.getByText('Sem reuniões plenárias marcadas esta semana.')).toHaveCount(0);

    // 3) Recess week (truly NO plenary Mon–Sun, next plenary is next week) + stale sync (>3 days)
    await page.unroute('**/rest/v1/**');
    await mockAgendaBackend(page, { events: [nextWeekPlenary], staleAgendaSync: true });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('Sem reuniões plenárias marcadas esta semana.')).toBeVisible();
    await expect(page.getByText(/Próximo plenário:/)).toBeVisible();
    await expect(page.getByTestId('landing-agenda-stale-notice')).toBeVisible();

    // 4) Empty agenda_events table WITH a live sync_state row for dataset=agenda -> block MUST stay hidden!
    await page.unroute('**/rest/v1/**');
    await mockAgendaBackend(page, { events: [], noAgendaSyncRow: false });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { name: 'Esta semana no Parlamento' })).toHaveCount(0);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`passes WCAG 2.2 AA axe checks in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await mockAgendaBackend(page, { staleAgendaFile: true });
      await page.goto('/agenda');
      await page.waitForLoadState('networkidle');

      await expectNoA11yViolations(page);
    });
  }

  test('fits a 390 px phone viewport with 200% text size without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockAgendaBackend(page, { staleAgendaFile: true });
    await page.goto('/agenda');
    await page.waitForLoadState('networkidle');

    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
