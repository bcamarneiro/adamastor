import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { transformAgenda } from './agenda.js';
import {
  classifyAgendaEventType,
  type DbAgendaEvent,
  extractAgendaSummary,
  extractInitiativeIds,
  normalizeAgendaEvents,
  parseAgendaDate,
  parseAgendaJsonText,
  parseAgendaTime,
} from './agenda-helpers.js';

const fixturePath = resolve(import.meta.dir, '__fixtures__/agenda-sample.json');
const fixtureRawText = readFileSync(fixturePath, 'utf8');
const fixtureData = JSON.parse(fixtureRawText) as unknown[];

describe('agenda helpers — real XVII fixture', () => {
  it('transforms every event from the real fixture with expected types and fields', () => {
    const events = normalizeAgendaEvents(fixtureData);
    expect(events).toHaveLength(8);

    const byId = new Map(events.map((ev) => [ev.external_id, ev]));

    // Plenary with initiatives (49025)
    const plenary = byId.get(49025);
    expect(plenary).toBeDefined();
    expect(plenary?.event_type).toBe('plenary');
    expect(plenary?.event_date).toBe('2027-01-06');
    expect(plenary?.start_time).toBe('15:00:00');
    expect(plenary?.end_time).toBe('23:59:00');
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
    expect(plenary?.summary).toContain('ORDEM DO DIA');
    expect(plenary?.summary).toContain('isenção temporária de IVA');

    // Committee meeting with both an initiative BID and a petition BID (49042)
    const committee = byId.get(49042);
    expect(committee?.event_type).toBe('committee');
    expect(committee?.committee).toBe('Comissão de Defesa Nacional');
    expect(committee?.official_url).toBe(
      'https://www.parlamento.pt/sites/com/XVIILeg/3CDN/Paginas/default.aspx'
    );
    // Must normalize empty string Local "" to null
    expect(committee?.location).toBeNull();
    // Must include initiative BID 377509 and NOT the petition BID
    expect(committee?.initiative_external_ids).toEqual(['377509']);

    // Working group (SectionId 10, ThemeId 2) -> committee, trailing whitespace trimmed
    const workingGroup = byId.get(49048);
    expect(workingGroup?.event_type).toBe('committee');
    expect(workingGroup?.committee).toBe(
      'Grupo de Trabalho de Acompanhamento da Plataforma Eletrónica para o Orçamento do Estado'
    );
    expect(workingGroup?.location).toBe('Sala 1');
    expect(workingGroup?.event_date).toBe('2026-12-29');

    // Subcommission (SectionId 3, ThemeId 2) -> committee
    const subcommission = byId.get(48931);
    expect(subcommission?.event_type).toBe('committee');
    expect(subcommission?.committee).toBe('Subcomissão para a Igualdade e Não Discriminação');

    // Other events: Conferência de Líderes, Visitas, Audiências GP
    expect(byId.get(49031)?.event_type).toBe('other');
    expect(byId.get(49031)?.summary).toBeNull();
    expect(byId.get(49049)?.event_type).toBe('other');
    expect(byId.get(49049)?.start_time).toBeNull();
    expect(byId.get(49056)?.event_type).toBe('other');
    expect(byId.get(49056)?.summary).toContain('Associação Cívica Exemplo');
  });
});

describe('agenda helpers — edge cases', () => {
  it('parses DD/MM/YYYY and YYYY-MM-DD dates and rejects invalid ones', () => {
    expect(parseAgendaDate('06/01/2027')).toBe('2027-01-06');
    expect(parseAgendaDate('2027-01-06')).toBe('2027-01-06');
    expect(parseAgendaDate('31/02/2027')).toBeNull();
    expect(parseAgendaDate('')).toBeNull();
    expect(parseAgendaDate(null)).toBeNull();
  });

  it('parses HH:MM:SS and HH:MM times and rejects invalid values', () => {
    expect(parseAgendaTime('15:00:00')).toBe('15:00:00');
    expect(parseAgendaTime('9:30')).toBe('09:30:00');
    expect(parseAgendaTime('25:00:00')).toBeNull();
    expect(parseAgendaTime(null)).toBeNull();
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

describe('transformAgenda — idempotent upsert', () => {
  it('upserts by external_id without deleting existing past events', async () => {
    const stored = new Map<number, DbAgendaEvent>();
    let deleteCalled = false;

    // Seed an older past event to verify it is preserved across syncs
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

    const fakeClient = {
      from(table: string) {
        expect(table).toBe('agenda_events');
        return {
          async upsert(rows: DbAgendaEvent[], options: { onConflict: string }) {
            expect(options.onConflict).toBe('external_id');
            for (const row of rows) {
              stored.set(row.external_id, row);
            }
            return { error: null };
          },
          delete() {
            deleteCalled = true;
            return this;
          },
        };
      },
    };

    const first = await transformAgenda(fixtureData, fakeClient);
    expect(first.processed).toBe(8);
    expect(first.failed).toBe(0);
    expect(first.byType).toEqual({ plenary: 2, committee: 3, other: 3 });
    expect(first.withInitiatives).toBe(2);
    expect(stored.size).toBe(9); // 1 past event kept + 8 upserted

    // Running again with the same fixture must remain idempotent
    const second = await transformAgenda(fixtureData, fakeClient);
    expect(second.processed).toBe(8);
    expect(stored.size).toBe(9);
    expect(stored.has(10001)).toBe(true);
    expect(deleteCalled).toBe(false);
  });
});
