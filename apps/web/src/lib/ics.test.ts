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
    // Unfolding (removing CRLF + single leading space) must round-trip cleanly
    expect(folded.replace(/\r\n /g, '')).toBe(longPortuguese);
  });
});

describe('ics — Europe/Lisbon timed and all-day events', () => {
  const fixedNow = new Date('2026-12-29T20:00:00Z');

  it('includes Europe/Lisbon VTIMEZONE and uses 2-hour fallback when end_time is 23:59:00 sentinel', () => {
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
        location: 'Plenário',
        summary: 'ORDEM DO DIA; Fixação da Ordem do Dia, requerida pelo BE',
      },
      fixedNow
    );

    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:Europe/Lisbon');
    expect(ics).toContain('TZNAME:WEST');
    expect(ics).toContain('TZNAME:WET');
    expect(ics).toContain('UID:agenda-49025@debaixo-dolho.pt');
    expect(ics).toContain('DTSTAMP:20261229T200000Z');
    expect(ics).toContain('DTSTART;TZID=Europe/Lisbon:20270106T150000');
    expect(ics).toContain('DTEND;TZID=Europe/Lisbon:20270106T170000');
    expect(ics).toContain('SUMMARY:Plenário — Reunião n.º 32');
    expect(ics).toContain('URL:https://agenda.parlamento.pt/');
    // Unfolded DESCRIPTION must escape semicolons and commas
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain('ORDEM DO DIA\\; Fixação da Ordem do Dia\\, requerida pelo BE');
  });

  it('uses explicit end_time when Parliament provides a real end time', () => {
    const ics = buildEventIcs(
      {
        external_id: 39250,
        event_date: '2027-01-07',
        end_date: '2027-01-07',
        start_time: '11:00:00',
        end_time: '13:00:00',
        all_day: false,
        title: 'Sessão solene',
      },
      fixedNow
    );

    expect(ics).toContain('DTSTART;TZID=Europe/Lisbon:20270107T110000');
    expect(ics).toContain('DTEND;TZID=Europe/Lisbon:20270107T130000');
  });

  it('emits VALUE=DATE with exclusive next-day DTEND for unscheduled-time or all-day events', () => {
    const ics = buildEventIcs(
      {
        external_id: 49049,
        event_date: '2027-01-04',
        end_date: '2027-01-04',
        start_time: null,
        end_time: null,
        all_day: false,
        title: 'Visitas guiadas ao Palácio de São Bento',
      },
      fixedNow
    );

    expect(ics).toContain('DTSTART;VALUE=DATE:20270104');
    expect(ics).toContain('DTEND;VALUE=DATE:20270105');
    expect(ics).not.toContain('BEGIN:VTIMEZONE');
  });

  it('combines multiple events into a single calendar for the filtered week', () => {
    const ics = buildAgendaIcs(
      [
        {
          external_id: 49025,
          event_date: '2027-01-06',
          start_time: '15:00:00',
          end_time: '23:59:00',
          title: 'Plenário',
        },
        {
          external_id: 49042,
          event_date: '2027-01-06',
          start_time: '11:00:00',
          end_time: '23:59:00',
          title: 'Comissão de Defesa Nacional',
          official_url: 'https://www.parlamento.pt/sites/com/XVIILeg/3CDN/Paginas/default.aspx',
        },
      ],
      'Agenda parlamentar (semana)',
      fixedNow
    );

    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('X-WR-CALNAME:Agenda parlamentar (semana)');
    expect(ics).toContain('UID:agenda-49025@debaixo-dolho.pt');
    expect(ics).toContain('UID:agenda-49042@debaixo-dolho.pt');
  });
});
