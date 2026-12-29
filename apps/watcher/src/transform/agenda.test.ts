import { describe, expect, it } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { type AgendaDbClient, loadAgendaSnapshotFile, transformAgenda } from './agenda.js';
import {
  classifyAgendaEventType,
  type DbAgendaEvent,
  decodeHtmlEntities,
  extractAgendaSummary,
  extractInitiativeIds,
  isExcludedAgendaItem,
  isInstitutionalSummaryTheme,
  normalizeAgendaEvent,
  normalizeAgendaEvents,
  parseAgendaDate,
  parseAgendaJsonText,
  parseAgendaTime,
} from './agenda-helpers.js';

const fixturePath = resolve(import.meta.dir, '__fixtures__/agenda-sample.json');
const fixtureRawText = readFileSync(fixturePath, 'utf8');
const fixtureData = JSON.parse(fixtureRawText) as unknown[];

function createFakeClient(stored: Map<number, DbAgendaEvent>, failUpsert = false) {
  const deleteCalls: Array<{ minDate: string; keptIds: number[] }> = [];

  const client: AgendaDbClient = {
    from(table: string) {
      expect(table).toBe('agenda_events');
      return {
        select(column: string, options: { count: 'exact'; head: true }) {
          expect(column).toBe('external_id');
          expect(options).toEqual({ count: 'exact', head: true });
          return {
            async gte(col: string, minDate: string) {
              expect(col).toBe('event_date');
              const futureCount = [...stored.values()].filter(
                (r) => r.event_date >= minDate
              ).length;
              return { count: futureCount, error: null };
            },
          };
        },
        async upsert(rows: DbAgendaEvent[], options: { onConflict: string }) {
          expect(options.onConflict).toBe('external_id');
          if (failUpsert) {
            return { error: { message: 'simulated upsert error' } };
          }
          for (const row of rows) {
            stored.set(row.external_id, row);
          }
          return { error: null };
        },
        delete() {
          return {
            gte(column: string, minDate: string) {
              expect(column).toBe('event_date');
              return {
                async not(col: string, op: string, listExpr: string) {
                  expect(col).toBe('external_id');
                  expect(op).toBe('in');
                  const keptIds = listExpr
                    .replace(/^\(|\)$/g, '')
                    .split(',')
                    .filter(Boolean)
                    .map(Number);
                  deleteCalls.push({ minDate, keptIds });
                  const keptSet = new Set(keptIds);
                  for (const [id, row] of stored.entries()) {
                    if (row.event_date >= minDate && !keptSet.has(id)) {
                      stored.delete(id);
                    }
                  }
                  return { error: null };
                },
              };
            },
          };
        },
      };
    },
  };

  return { client, deleteCalls };
}

describe('agenda helpers — real XVII fixture, privacy allowlist & exclusions', () => {
  it('excludes ThemeId 13 (Resumo da Calendarização) and keeps full summaries only for institutional themes', () => {
    const events = normalizeAgendaEvents(fixtureData);
    // 9 raw entries in fixture minus 1 excluded ThemeId 13 (48722) = 8 events
    expect(events).toHaveLength(8);

    const byId = new Map(events.map((ev) => [ev.external_id, ev]));
    expect(byId.has(48722)).toBe(false);

    // Plenary with initiatives (ThemeId 7 - institutional allowlist)
    const plenary = byId.get(49025);
    expect(plenary).toBeDefined();
    expect(plenary?.event_type).toBe('plenary');
    expect(plenary?.event_date).toBe('2027-01-06');
    expect(plenary?.start_time).toBe('15:00:00');
    // 23:59:00 open-ended sentinel normalized to null
    expect(plenary?.end_time).toBeNull();
    expect(plenary?.location).toBe('Plenário');
    expect(plenary?.subtitle).toBe('Reunião n.º 32');
    expect(plenary?.legislature).toBe('XVII');
    expect(plenary?.initiative_external_ids).toEqual([
      '377454',
      '377530',
      '377531',
      '377532',
      '377533',
      '377534',
      '377535',
    ]);
    // Full summary is NOT cut at 600 chars
    expect(plenary?.summary).toContain('ORDEM DO DIA');
    expect(plenary?.summary).toContain('isenção temporária de IVA');
    expect((plenary?.summary?.length ?? 0) > 600).toBe(true);

    // Committee meeting with both an initiative BID and a petition BID (ThemeId 2 - allowlist)
    const committee = byId.get(49042);
    expect(committee?.event_type).toBe('committee');
    expect(committee?.committee).toBe('Comissão de Defesa Nacional');
    expect(committee?.official_url).toBe(
      'https://www.parlamento.pt/sites/com/XVIILeg/3CDN/Paginas/default.aspx'
    );
    expect(committee?.location).toBeNull();
    expect(committee?.initiative_external_ids).toEqual(['377509']);

    // Working group (SectionId 10, ThemeId 2) -> committee, trailing whitespace trimmed
    const workingGroup = byId.get(49048);
    expect(workingGroup?.event_type).toBe('committee');
    expect(workingGroup?.committee).toBe(
      'Grupo de Trabalho de Acompanhamento da Plataforma Eletrónica para o Orçamento do Estado'
    );
    expect(workingGroup?.location).toBe('Sala 1');

    // Subcommission (SectionId 3, ThemeId 2) -> committee
    const subcommission = byId.get(48931);
    expect(subcommission?.event_type).toBe('committee');
    expect(subcommission?.committee).toBe('Subcomissão para a Igualdade e Não Discriminação');

    // Conferência de Líderes (ThemeId 5 - institutional allowlist)
    expect(byId.get(49031)?.event_type).toBe('other');
    expect(byId.get(49031)?.title).toBe('Conferência de Líderes');

    // PRIVACY: Theme 15 (Visitas) and Theme 14 (Audiências GP) must NEVER expose summary or citizen names
    const visits = byId.get(49049);
    expect(visits?.event_type).toBe('other');
    expect(visits?.summary).toBeNull();
    expect(visits?.subtitle).toBeNull();
    expect(visits?.title).toBe('Visitas ao Palácio de S. Bento');

    const audience = byId.get(49056);
    expect(audience?.event_type).toBe('other');
    expect(audience?.summary).toBeNull();
    expect(audience?.subtitle).toBeNull();
    expect(audience?.title).toBe('Grupos Parlamentares / Partidos / DURP / Ninsc');
    expect(JSON.stringify(audience)).not.toContain('Cidadao Ficticio Exemplo');
  });

  it('prevents private names from leaking via Title, Subtitle, or InternetText on non-institutional themes', () => {
    const privateName = 'Pessoa Privada Ficticia';
    for (const themeCase of [
      { ThemeId: 14, Theme: 'Grupos Parlamentares / Partidos / DURP / Ninsc' },
      { ThemeId: 15, Theme: 'Visitas ao Palácio de S. Bento' },
      { ThemeId: 16, Theme: 'Assistências ao Plenário' },
      { ThemeId: 99, Theme: 'Outro Tema Desconhecido' },
    ]) {
      const row = normalizeAgendaEvent({
        Id: 99000 + themeCase.ThemeId,
        EventStartDate: '10/01/2027',
        EventEndDate: '10/01/2027',
        EventStartTime: '15:00:00',
        EventEndTime: '23:59:00',
        ThemeId: themeCase.ThemeId,
        Theme: themeCase.Theme,
        Section: themeCase.Theme,
        Title: `Audiência com ${privateName}`,
        Subtitle: `Reunião de ${privateName}`,
        OrgDes: `Org ${privateName}`,
        InternetText: `&lt;p&gt;15h00 - ${privateName}&lt;/p&gt;`,
      });

      expect(row).not.toBeNull();
      expect(row?.title).toBe(themeCase.Theme);
      expect(row?.subtitle).toBeNull();
      expect(row?.summary).toBeNull();
      expect(row?.committee).toBeNull();
      expect(row?.initiative_external_ids).toEqual([]);
      expect(JSON.stringify(row)).not.toContain(privateName);
    }
  });

  it('only allowlists institutional ThemeIds (1, 2, 5, 7) and excludes ThemeId 13', () => {
    expect(isInstitutionalSummaryTheme({ ThemeId: 1 })).toBe(true);
    expect(isInstitutionalSummaryTheme({ ThemeId: 2 })).toBe(true);
    expect(isInstitutionalSummaryTheme({ ThemeId: 5 })).toBe(true);
    expect(isInstitutionalSummaryTheme({ ThemeId: 7 })).toBe(true);
    expect(isInstitutionalSummaryTheme({ ThemeId: 14 })).toBe(false);
    expect(isInstitutionalSummaryTheme({ ThemeId: 15 })).toBe(false);
    expect(isInstitutionalSummaryTheme({ ThemeId: 16 })).toBe(false);
    expect(isInstitutionalSummaryTheme({ ThemeId: 8 })).toBe(false);
    expect(isExcludedAgendaItem({ ThemeId: 13 })).toBe(true);
    expect(isExcludedAgendaItem({ SectionId: 23 })).toBe(true);
  });
});

describe('agenda helpers — edge cases & robustness', () => {
  it('parses DD/MM/YYYY and YYYY-MM-DD dates and rejects invalid ones', () => {
    expect(parseAgendaDate('06/01/2027')).toBe('2027-01-06');
    expect(parseAgendaDate('2027-01-06')).toBe('2027-01-06');
    expect(parseAgendaDate('31/02/2027')).toBeNull();
    expect(parseAgendaDate('')).toBeNull();
    expect(parseAgendaDate(null)).toBeNull();
  });

  it('parses HH:MM:SS and HH:MM times, rejects invalid values, and treats 23:59 as null', () => {
    expect(parseAgendaTime('15:00:00')).toBe('15:00:00');
    expect(parseAgendaTime('9:30')).toBe('09:30:00');
    expect(parseAgendaTime('23:59:00')).toBeNull();
    expect(parseAgendaTime('23:59')).toBeNull();
    expect(parseAgendaTime('25:00:00')).toBeNull();
    expect(parseAgendaTime(null)).toBeNull();
  });

  it('replaces out-of-range numeric HTML entities with U+FFFD instead of throwing', () => {
    expect(() => decodeHtmlEntities('A&#99999999;B&#x110000;C&#55296;D')).not.toThrow();
    expect(decodeHtmlEntities('A&#99999999;B&#x110000;C&#55296;D')).toBe('A\uFFFDB\uFFFDC\uFFFDD');
    expect(extractAgendaSummary('&lt;p&gt;Texto &#99999999; seguro&lt;/p&gt;')).toBe(
      'Texto \uFFFD seguro'
    );
  });

  it('handles UTF-8 BOM and single-object payloads', () => {
    const single = fixtureData[0];
    const withBom = `\uFEFF${JSON.stringify(single)}`;
    const events = parseAgendaJsonText(withBom);
    expect(events).toHaveLength(1);
    expect(events[0]?.external_id).toBe(49048);
  });

  it('strips Outlook <style> blocks and decodes double-escaped HTML entities', () => {
    const raw =
      '&lt;html&gt;&lt;head&gt;&lt;style&gt;span.X { color: red; }&lt;/style&gt;&lt;/head&gt;&lt;body&gt;&lt;p&gt;Sess&amp;atilde;o de inaugura&amp;ccedil;&amp;atilde;o&lt;/p&gt;&lt;/body&gt;&lt;/html&gt;';
    expect(extractAgendaSummary(raw)).toBe('Sessão de inauguração');
  });

  it('extracts only initiative BIDs and deduplicates them', () => {
    const raw =
      '&lt;a href=&quot;https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=111&quot;&gt;A&lt;/a&gt;' +
      '&lt;a href=&quot;https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePeticao.aspx?BID=222&quot;&gt;B&lt;/a&gt;' +
      '&lt;a href=&quot;http://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=111&quot;&gt;A2&lt;/a&gt;';
    expect(extractInitiativeIds(raw)).toEqual(['111']);
  });

  it('classifies Conferência dos Presidentes das Comissões Parlamentares as other', () => {
    expect(
      classifyAgendaEventType({
        ThemeId: 1,
        Theme: 'Conferência dos Presidentes das Comissões Parlamentares',
        SectionId: 6,
        Section: 'Conferência dos Presidentes das Comissões Parlamentares',
      })
    ).toBe('other');
  });
});

describe('loadAgendaSnapshotFile — missing vs corrupt JSON', () => {
  it('distinguishes missing ENOENT files from corrupt JSON', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agenda-test-'));
    try {
      // Missing file returns status: 'missing'
      const missing = await loadAgendaSnapshotFile(join(dir, 'nope.json'));
      expect(missing).toEqual({ status: 'missing' });

      // Corrupt JSON throws instead of silently succeeding
      const corruptPath = join(dir, 'corrupt.json');
      writeFileSync(corruptPath, '{not valid json', 'utf8');
      await expect(loadAgendaSnapshotFile(corruptPath)).rejects.toThrow(/Invalid JSON/);

      // Empty file throws instead of silently succeeding
      const emptyPath = join(dir, 'empty.json');
      writeFileSync(emptyPath, '   ', 'utf8');
      await expect(loadAgendaSnapshotFile(emptyPath)).rejects.toThrow(/empty/);

      // Valid BOM-prefixed file loads cleanly
      const bomPath = join(dir, 'bom.json');
      writeFileSync(bomPath, `\uFEFF${JSON.stringify(fixtureData.slice(0, 1))}`, 'utf8');
      const loaded = await loadAgendaSnapshotFile(bomPath);
      expect(loaded.status).toBe('loaded');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('transformAgenda — sync, pruning cancelled future rows, and updated_at', () => {
  it('deletes removed future rows (>= today Lisbon), keeps past rows, and updates updated_at', async () => {
    const stored = new Map<number, DbAgendaEvent>();

    // Seed one past event and one cancelled future event
    stored.set(10001, {
      external_id: 10001,
      event_date: '2026-10-01',
      end_date: '2026-10-01',
      start_time: '15:00:00',
      end_time: '18:00:00',
      all_day: false,
      post_plenary: false,
      title: 'Plenário anterior',
      subtitle: null,
      event_type: 'plenary',
      section: 'Plenário',
      section_id: 4,
      theme: 'Plenário',
      theme_id: 7,
      committee: null,
      location: 'Plenário',
      meeting_number: '1',
      official_url: null,
      summary: null,
      initiative_external_ids: [],
      legislature: 'XVII',
      order_value: 0,
    });
    stored.set(88888, {
      external_id: 88888,
      event_date: '2027-01-10',
      end_date: '2027-01-10',
      start_time: '15:00:00',
      end_time: null,
      all_day: false,
      post_plenary: false,
      title: 'Sessão cancelada',
      subtitle: null,
      event_type: 'plenary',
      section: 'Plenário',
      section_id: 4,
      theme: 'Plenário',
      theme_id: 7,
      committee: null,
      location: null,
      meeting_number: null,
      official_url: null,
      summary: null,
      initiative_external_ids: [],
      legislature: 'XVII',
      order_value: 0,
    });

    const { client, deleteCalls } = createFakeClient(stored);
    const t1 = new Date('2026-12-29T10:00:00Z');
    const first = await transformAgenda(fixtureData, { client, now: t1 });

    expect(first.processed).toBe(8);
    expect(first.failed).toBe(0);
    expect(first.prunedFuture).toBe(true);
    expect(deleteCalls).toHaveLength(1);
    expect(deleteCalls[0]?.minDate).toBe('2026-12-29');

    // Past event (10001) kept; cancelled future event (88888) deleted!
    expect(stored.has(10001)).toBe(true);
    expect(stored.has(88888)).toBe(false);
    expect(stored.size).toBe(9);
    expect(stored.get(49025)?.updated_at).toBe('2026-12-29T10:00:00.000Z');

    // Subsequent sync updates updated_at cleanly
    const t2 = new Date('2026-12-30T10:00:00Z');
    const second = await transformAgenda(fixtureData, { client, now: t2 });
    expect(second.processed).toBe(8);
    expect(stored.get(49025)?.updated_at).toBe('2026-12-30T10:00:00.000Z');
  });

  it('never deletes rows when the file is empty, invalid, or upsert fails', async () => {
    const stored = new Map<number, DbAgendaEvent>();
    stored.set(88888, {
      external_id: 88888,
      event_date: '2027-01-10',
      end_date: '2027-01-10',
      start_time: '15:00:00',
      end_time: null,
      all_day: false,
      post_plenary: false,
      title: 'Plenário futuro',
      subtitle: null,
      event_type: 'plenary',
      section: 'Plenário',
      section_id: 4,
      theme: 'Plenário',
      theme_id: 7,
      committee: null,
      location: null,
      meeting_number: null,
      official_url: null,
      summary: null,
      initiative_external_ids: [],
      legislature: 'XVII',
      order_value: 0,
    });

    const { client: okClient, deleteCalls: emptyDeletes } = createFakeClient(stored);
    await transformAgenda([], { client: okClient });
    await transformAgenda(null, { client: okClient });
    expect(emptyDeletes).toHaveLength(0);
    expect(stored.has(88888)).toBe(true);

    const { client: failClient, deleteCalls: failDeletes } = createFakeClient(stored, true);
    const failedResult = await transformAgenda(fixtureData, { client: failClient });
    expect(failedResult.failed).toBe(8);
    expect(failedResult.prunedFuture).toBe(false);
    expect(failDeletes).toHaveLength(0);
    expect(stored.has(88888)).toBe(true);
  });

  it('skips pruning when the file has fewer than 50% of currently stored future rows', async () => {
    const stored = new Map<number, DbAgendaEvent>();
    for (let i = 1; i <= 6; i++) {
      stored.set(70000 + i, {
        external_id: 70000 + i,
        event_date: `2027-01-1${i}`,
        end_date: `2027-01-1${i}`,
        start_time: '15:00:00',
        end_time: null,
        all_day: false,
        post_plenary: false,
        title: `Sessão ${i}`,
        subtitle: null,
        event_type: 'plenary',
        section: 'Plenário',
        section_id: 4,
        theme: 'Plenário',
        theme_id: 7,
        committee: null,
        location: null,
        meeting_number: null,
        official_url: null,
        summary: null,
        initiative_external_ids: [],
        legislature: 'XVII',
        order_value: 0,
      });
    }

    // Partial file with only 2 future events (< 50% of 6 stored future rows)
    const partialFile = fixtureData.slice(0, 2);
    const { client, deleteCalls } = createFakeClient(stored);
    const result = await transformAgenda(partialFile, {
      client,
      now: new Date('2026-12-29T10:00:00Z'),
    });

    expect(result.processed).toBe(2);
    expect(result.prunedFuture).toBe(false);
    expect(result.pruneSkipReason).toBe('partial-file');
    expect(deleteCalls).toHaveLength(0);
    expect(stored.has(70001)).toBe(true);
    expect(stored.has(70006)).toBe(true);
  });

  it('skips pruning when the newest event date in the file is before today', async () => {
    const stored = new Map<number, DbAgendaEvent>();
    stored.set(99001, {
      external_id: 99001,
      event_date: '2027-02-01',
      end_date: '2027-02-01',
      start_time: '15:00:00',
      end_time: null,
      all_day: false,
      post_plenary: false,
      title: 'Plenário futuro',
      subtitle: null,
      event_type: 'plenary',
      section: 'Plenário',
      section_id: 4,
      theme: 'Plenário',
      theme_id: 7,
      committee: null,
      location: null,
      meeting_number: null,
      official_url: null,
      summary: null,
      initiative_external_ids: [],
      legislature: 'XVII',
      order_value: 0,
    });

    const { client, deleteCalls } = createFakeClient(stored);
    // Today is 2027-01-20, after every event date in fixtureData (newest is 2027-01-08)
    const result = await transformAgenda(fixtureData, {
      client,
      now: new Date('2027-01-20T10:00:00Z'),
    });

    expect(result.processed).toBe(8);
    expect(result.prunedFuture).toBe(false);
    expect(result.pruneSkipReason).toBe('stale-file');
    expect(deleteCalls).toHaveLength(0);
    expect(stored.has(99001)).toBe(true);
  });

  it('never prunes rows that failed to parse in the current run', async () => {
    const stored = new Map<number, DbAgendaEvent>();
    const baseFutureRow: DbAgendaEvent = {
      external_id: 88881,
      event_date: '2027-01-09',
      end_date: '2027-01-09',
      start_time: '15:00:00',
      end_time: null,
      all_day: false,
      post_plenary: false,
      title: 'Evento com falha de parse',
      subtitle: null,
      event_type: 'plenary',
      section: 'Plenário',
      section_id: 4,
      theme: 'Plenário',
      theme_id: 7,
      committee: null,
      location: null,
      meeting_number: null,
      official_url: null,
      summary: null,
      initiative_external_ids: [],
      legislature: 'XVII',
      order_value: 0,
    };
    // Existing future row whose new payload has a corrupt date (identifiable Id 88881)
    stored.set(88881, baseFutureRow);
    // Genuine cancelled event not present in the file at all (88882)
    stored.set(88882, {
      ...baseFutureRow,
      external_id: 88882,
      title: 'Evento cancelado',
    });

    const payloadWithIdentifiableFailure = [
      ...fixtureData,
      { Id: 88881, EventStartDate: '31/02/2027', ThemeId: 7, Title: 'Plenário' },
    ];
    const { client } = createFakeClient(stored);
    const result = await transformAgenda(payloadWithIdentifiableFailure, {
      client,
      now: new Date('2026-12-29T10:00:00Z'),
    });

    expect(result.parseFailures).toBe(1);
    expect(result.prunedFuture).toBe(true);
    // 88881 failed to parse -> MUST NOT be pruned!
    expect(stored.has(88881)).toBe(true);
    // 88882 was genuinely removed -> pruned cleanly
    expect(stored.has(88882)).toBe(false);

    // Also: an unidentifiable parse failure (missing Id) must skip pruning altogether
    stored.set(88883, {
      ...baseFutureRow,
      external_id: 88883,
      title: 'Outro futuro',
    });
    const payloadWithUnidentifiableFailure = [
      ...fixtureData,
      { Id: null, EventStartDate: '06/01/2027', ThemeId: 7, Title: 'Sem Id' },
    ];
    const { client: client2, deleteCalls: deleteCalls2 } = createFakeClient(stored);
    const result2 = await transformAgenda(payloadWithUnidentifiableFailure, {
      client: client2,
      now: new Date('2026-12-29T10:00:00Z'),
    });

    expect(result2.prunedFuture).toBe(false);
    expect(result2.pruneSkipReason).toBe('unidentifiable-parse-failures');
    expect(deleteCalls2).toHaveLength(0);
    expect(stored.has(88883)).toBe(true);
  });
});
