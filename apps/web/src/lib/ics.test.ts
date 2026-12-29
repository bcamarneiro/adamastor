import { describe, expect, it } from 'vitest';
import { buildAgendaIcs, buildEventIcs, escapeIcsText, foldIcsLine } from './ics';

describe('ics — escaping and folding', () => {
  it('escapes backslashes, semicolons, commas and newlines per RFC 5545', () => {
    expect(escapeIcsText('Comissão A; B, C\\D\nLinha 2\r\nLinha 3')).toBe(
      'Comissão A\\; B\\, C\\\\D\\nLinha 2\\nLinha 3'
    );
  });

  it('folds lines longer than 75 UTF-8 octets without breaking multi-byte characters', () => {
    const longPortuguese = `SUMMARY:${'Apreciação e discussão parlamentar sobre habitação pública '.repeat(3)}`;
    const folded = foldIcsLine(longPortuguese);
    const parts = folded.split('\r\n');

    expect(parts.length).toBeGreaterThan(1);
    const encoder = new TextEncoder();
    for (const part of parts) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(folded.replace(/\r\n /g, '')).toBe(longPortuguese);
  });
});

describe('ics — faithful data (no invented DTEND or LOCATION)', () => {
  const fixedNow = new Date('2026-12-29T20:00:00Z');

  it('omits DTEND and DURATION when end_time is null or 23:59:00, and omits LOCATION when absent', () => {
    const ics = buildEventIcs(
      {
        external_id: 49025,
        event_date: '2027-01-06',
        end_date: '2027-01-06',
        start_time: '15:00:00',
        end_time: '23:59:00',
        all_day: false,
        title: 'Plenário',
        subtitle: 'Reunião n.º 32',
        location: null,
        summary: 'ORDEM DO DIA; Fixação da Ordem do Dia, requerida pelo BE',
      },
      fixedNow
    );

    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:Europe/Lisbon');
    expect(ics).toContain('UID:agenda-49025@debaixo-dolho.pt');
    expect(ics).toContain('DTSTAMP:20261229T200000Z');
    expect(ics).toContain('DTSTART;TZID=Europe/Lisbon:20270106T150000');
    // Must NEVER invent DTEND or DURATION for open-ended / 23:59 events
    expect(ics).not.toContain('DTEND;TZID=Europe/Lisbon');
    expect(ics).not.toContain('DURATION:');
    // Must NEVER invent LOCATION when source has none
    expect(ics).not.toContain('\r\nLOCATION:');
    expect(ics).toContain('SUMMARY:Plenário — Reunião n.º 32');
    expect(ics).toContain('URL:https://agenda.parlamento.pt/');
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain('ORDEM DO DIA\\; Fixação da Ordem do Dia\\, requerida pelo BE');
  });

  it('emits DTEND and LOCATION verbatim when Parliament provides real values', () => {
    const ics = buildEventIcs(
      {
        external_id: 39250,
        event_date: '2027-01-07',
        end_date: '2027-01-07',
        start_time: '11:00:00',
        end_time: '13:00:00',
        all_day: false,
        title: 'Sessão solene',
        location: 'Sala do Senado',
      },
      fixedNow
    );

    expect(ics).toContain('DTSTART;TZID=Europe/Lisbon:20270107T110000');
    expect(ics).toContain('DTEND;TZID=Europe/Lisbon:20270107T130000');
    expect(ics).toContain('LOCATION:Sala do Senado');
  });

  it('treats 23:59:00 start_time or null start_time as VALUE=DATE (unscheduled time)', () => {
    const icsNull = buildEventIcs(
      {
        external_id: 49049,
        event_date: '2027-01-04',
        end_date: '2027-01-04',
        start_time: null,
        end_time: null,
        all_day: false,
        title: 'Visitas ao Palácio de S. Bento',
      },
      fixedNow
    );
    expect(icsNull).toContain('DTSTART;VALUE=DATE:20270104');
    expect(icsNull).toContain('DTEND;VALUE=DATE:20270105');
    expect(icsNull).not.toContain('BEGIN:VTIMEZONE');

    const icsSentinelStart = buildEventIcs(
      {
        external_id: 49099,
        event_date: '2027-01-04',
        end_date: '2027-01-04',
        start_time: '23:59:00',
        end_time: '23:59:00',
        all_day: false,
        title: 'Evento sem hora',
      },
      fixedNow
    );
    expect(icsSentinelStart).toContain('DTSTART;VALUE=DATE:20270104');
    expect(icsSentinelStart).not.toContain('T235900');
  });

  it('excludes Resumo da Calendarização and combines valid events for a week calendar', () => {
    const ics = buildAgendaIcs(
      [
        {
          external_id: 48722,
          event_date: '2026-12-31',
          section: 'Resumo da Calendarização',
          title: 'Calendarização de dezembro de 2026',
        },
        {
          external_id: 49025,
          event_date: '2027-01-06',
          start_time: '15:00:00',
          end_time: null,
          title: 'Plenário',
        },
        {
          external_id: 49042,
          event_date: '2027-01-06',
          start_time: '11:00:00',
          end_time: null,
          title: 'Comissão de Defesa Nacional',
          official_url: 'https://www.parlamento.pt/sites/com/XVIILeg/3CDN/Paginas/default.aspx',
        },
      ],
      'Agenda parlamentar (4 jan – 10 jan)',
      fixedNow
    );

    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).not.toContain('UID:agenda-48722@debaixo-dolho.pt');
    expect(ics).toContain('UID:agenda-49025@debaixo-dolho.pt');
    expect(ics).toContain('UID:agenda-49042@debaixo-dolho.pt');
  });
});
