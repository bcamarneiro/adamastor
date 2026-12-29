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
  summary: string | null;
  initiative_external_ids: string[];
  legislature: string | null;
  order_value: number;
}

function isoDaysFromToday(offsetDays: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Lisbon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = Number(parts.find((p) => p.type === 'year')?.value ?? 2026);
  const m = Number(parts.find((p) => p.type === 'month')?.value ?? 1);
  const d = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return `${String(dt.getUTCFullYear()).padStart(4, '0')}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function buildMockAgenda(): MockAgendaEvent[] {
  const day1 = isoDaysFromToday(1);
  const day2 = isoDaysFromToday(2);
  const day3 = isoDaysFromToday(3);
  const pastDay = isoDaysFromToday(-2);

  return [
    {
      external_id: 49042,
      event_date: day1,
      end_date: day1,
      start_time: '11:00:00',
      end_time: '23:59:00',
      all_day: false,
      post_plenary: false,
      title: 'Comissão de Defesa Nacional',
      subtitle: 'Reunião n.º 19',
      event_type: 'committee',
      section: 'Comissões Parlamentares',
      committee: 'Comissão de Defesa Nacional',
      location: 'Sala 3',
      meeting_number: '19',
      official_url: 'https://www.parlamento.pt/sites/com/XVIILeg/3CDN/Paginas/default.aspx',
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
      end_time: '23:59:00',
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
      end_time: '23:59:00',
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
      summary: 'ORDEM DO DIA; Debate sobre habitação pública, com votação na generalidade.',
      initiative_external_ids: ['377454'],
      legislature: 'XVII',
      order_value: 0,
    },
    {
      external_id: 49024,
      event_date: day2,
      end_date: day2,
      start_time: '15:00:00',
      end_time: '23:59:00',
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
      summary: 'Declarações políticas e votações regimentais.',
      initiative_external_ids: [],
      legislature: 'XVII',
      order_value: 0,
    },
    {
      external_id: 49026,
      event_date: day3,
      end_date: day3,
      start_time: '10:00:00',
      end_time: '23:59:00',
      all_day: false,
      post_plenary: false,
      title: 'Plenário',
      subtitle: 'Reunião n.º 34',
      event_type: 'plenary',
      section: 'Plenário',
      committee: null,
      location: 'Plenário',
      meeting_number: '34',
      official_url: null,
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
  staleAgenda?: boolean;
}

async function mockAgendaBackend(page: Page, options: MockOptions = {}) {
  const allEvents = options.events ?? buildMockAgenda();
  const now = new Date();
  const staleChangedAt = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString();
  const freshChangedAt = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString();

  await page.route('**/rest/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;

    if (path.endsWith('/sync_state')) {
      const datasetFilter = url.searchParams.get('dataset');
      if (datasetFilter === 'eq.agenda') {
        const accept = route.request().headers().accept ?? '';
        const row = {
          last_synced_at: now.toISOString(),
          last_changed_at: options.staleAgenda ? staleChangedAt : freshChangedAt,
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

      let filtered = [...allEvents];
      const dateParam = url.searchParams.get('event_date');
      if (dateParam?.startsWith('gte.')) {
        const min = dateParam.slice(4);
        filtered = filtered.filter((e) => e.event_date >= min);
      } else if (dateParam?.startsWith('lt.')) {
        const max = dateParam.slice(3);
        filtered = filtered.filter((e) => e.event_date < max);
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
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(filtered.slice(0, limit)),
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

    if (path.endsWith('/district_stats') || path.endsWith('/deputies')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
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
  test('groups upcoming events by day with plenary first, filters in URL, links initiatives and downloads .ics', async ({
    page,
  }) => {
    await mockAgendaBackend(page);
    await page.goto('/agenda');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { level: 1, name: 'Agenda' })).toBeVisible();

    // First day has 3 events: Plenary (15:00) must appear BEFORE Conferência (10:30) and Comissão (11:00)
    const firstDaySection = page.locator('main section').first();
    const firstDayTitles = await firstDaySection.locator('h3').allTextContents();
    expect(firstDayTitles).toEqual([
      'Plenário',
      'Conferência de Líderes',
      'Comissão de Defesa Nacional',
    ]);

    // Lisbon time is explicitly labelled
    await expect(firstDaySection.getByText('15:00 (hora de Lisboa)')).toBeVisible();

    // Held initiative links to /initiatives/:id/details
    const heldInitiative = page.getByRole('link', {
      name: /Projeto de Lei n\.º 850\/XVII\/2\.ª — Repõe isenção temporária de IVA/,
    });
    await expect(heldInitiative).toHaveAttribute('href', '/initiatives/377454/details');

    // Download single-event .ics and inspect RFC 5545 content
    const singleDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Guardar no calendário: Plenário' }).first().click();
    const singleDownload = await singleDownloadPromise;
    expect(singleDownload.suggestedFilename()).toBe('agenda-parlamento-49025.ics');
    const singlePath = await singleDownload.path();
    const singleIcs = await readFile(singlePath ?? '', 'utf8');
    expect(singleIcs).toContain('BEGIN:VCALENDAR');
    expect(singleIcs).toContain('TZID:Europe/Lisbon');
    expect(singleIcs).toContain('DTSTART;TZID=Europe/Lisbon:');
    expect(singleIcs).toContain('UID:agenda-49025@debaixo-dolho.pt');

    // Download filtered week .ics
    const weekDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Guardar semana no calendário (.ics)' }).click();
    const weekDownload = await weekDownloadPromise;
    expect(weekDownload.suggestedFilename()).toMatch(/^agenda-parlamento-semana-/);
    const weekPath = await weekDownload.path();
    const weekIcs = await readFile(weekPath ?? '', 'utf8');
    expect((weekIcs.match(/BEGIN:VEVENT/g) ?? []).length).toBeGreaterThanOrEqual(3);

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

    // Clear filters and test search keeping focus
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    const searchField = page.getByLabel('Pesquisar na agenda');
    await searchField.pressSequentially('habitacao', { delay: 60 });
    await expect(page).toHaveURL(/q=habitacao/);
    await expect(searchField).toBeFocused();
    await expect(page.getByRole('heading', { level: 3, name: 'Plenário' })).toHaveCount(1);

    // Reach past days via "Dias anteriores"
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await page.getByRole('button', { name: 'Dias anteriores' }).click();
    await expect(page).toHaveURL(/vista=anteriores/);
    await expect(page.getByRole('heading', { level: 3, name: 'Comissão de Saúde' })).toBeVisible();
  });

  test('displays stale notice when agenda dataset is unchanged for more than 7 days', async ({
    page,
  }) => {
    await mockAgendaBackend(page, { staleAgenda: true });
    await page.goto('/agenda');
    await page.waitForLoadState('networkidle');

    const notice = page.getByTestId('agenda-stale-notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(/sem alterações há \d+ dias/);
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

  test('shows "Esta semana no Parlamento" on the landing page with next 3 plenary items, and hides it when empty', async ({
    page,
  }) => {
    await mockAgendaBackend(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { name: 'Esta semana no Parlamento' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver toda a agenda' })).toHaveAttribute(
      'href',
      '/agenda'
    );
    await expect(page.getByText('Plenário — Reunião n.º 32')).toBeVisible();
    await expect(page.getByText('Plenário — Reunião n.º 33')).toBeVisible();
    await expect(page.getByText('Plenário — Reunião n.º 34')).toBeVisible();

    // When agenda table is missing or empty, the block must be completely hidden
    await page.unroute('**/rest/v1/**');
    await mockAgendaBackend(page, { missingTable: true });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { name: 'Esta semana no Parlamento' })).toHaveCount(0);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`passes WCAG 2.2 AA axe checks in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await mockAgendaBackend(page, { staleAgenda: true });
      await page.goto('/agenda');
      await page.waitForLoadState('networkidle');

      await expectNoA11yViolations(page);
    });
  }

  test('fits a 390 px phone viewport with 200% text size without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockAgendaBackend(page, { staleAgenda: true });
    await page.goto('/agenda');
    await page.waitForLoadState('networkidle');

    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
