import { describe, expect, it } from 'vitest';
import {
  type AgendaEvent,
  addDaysIso,
  formatEventTimeLisbon,
  formatLisbonCompactDate,
  formatLisbonDayHeading,
  getAgendaFreshness,
  getExportWeekBounds,
  groupAgendaByDay,
  isAgendaEventPastInLisbon,
  isMissingTableError,
  lisbonWeekBounds,
  quotePostgrestValue,
  todayInLisbon,
} from './agenda';

function makeEvent(overrides: Partial<AgendaEvent>): AgendaEvent {
  return {
    external_id: 1,
    event_date: '2027-01-06',
    end_date: '2027-01-06',
    start_time: '15:00:00',
    end_time: null,
    all_day: false,
    post_plenary: false,
    title: 'Evento',
    subtitle: null,
    event_type: 'other',
    section: null,
    committee: null,
    location: null,
    meeting_number: null,
    official_url: null,
    summary_excerpt: null,
    has_more_summary: false,
    initiative_external_ids: [],
    legislature: 'XVII',
    order_value: 0,
    ...overrides,
  };
}

describe('agenda helpers', () => {
  it('computes todayInLisbon using Europe/Lisbon time zone', () => {
    expect(todayInLisbon(new Date('2026-07-01T23:30:00Z'))).toBe('2026-07-02');
    expect(todayInLisbon(new Date('2026-12-29T23:30:00Z'))).toBe('2026-12-29');
  });

  it('computes Monday–Sunday Lisbon week bounds across year boundaries', () => {
    // 2026-12-29 is Tuesday -> Monday 2026-12-28 to Sunday 2027-01-03
    expect(lisbonWeekBounds('2026-12-29')).toEqual({
      monday: '2026-12-28',
      sunday: '2027-01-03',
    });
    // Monday itself
    expect(lisbonWeekBounds('2027-01-04')).toEqual({
      monday: '2027-01-04',
      sunday: '2027-01-10',
    });
    // Sunday itself
    expect(lisbonWeekBounds('2027-01-03')).toEqual({
      monday: '2026-12-28',
      sunday: '2027-01-03',
    });
  });

  it('groups events by day and sorts plenary first within each day, then by time', () => {
    const events = [
      makeEvent({
        external_id: 10,
        event_date: '2027-01-06',
        start_time: '10:00:00',
        event_type: 'committee',
        title: 'Comissão A',
      }),
      makeEvent({
        external_id: 11,
        event_date: '2027-01-06',
        start_time: '15:00:00',
        event_type: 'plenary',
        title: 'Plenário',
      }),
      makeEvent({
        external_id: 12,
        event_date: '2027-01-06',
        start_time: '09:30:00',
        event_type: 'other',
        title: 'Conferência',
      }),
      makeEvent({
        external_id: 13,
        event_date: '2027-01-06',
        start_time: null,
        event_type: 'other',
        title: 'Visitas',
      }),
      makeEvent({
        external_id: 14,
        event_date: '2027-01-05',
        start_time: '14:00:00',
        event_type: 'committee',
        title: 'Comissão B',
      }),
    ];

    const grouped = groupAgendaByDay(events, 'asc');
    expect(grouped.map((g) => g.date)).toEqual(['2027-01-05', '2027-01-06']);
    expect(grouped[1].events.map((e) => e.external_id)).toEqual([11, 12, 10, 13]);

    const descending = groupAgendaByDay(events, 'desc');
    expect(descending.map((g) => g.date)).toEqual(['2027-01-06', '2027-01-05']);
    expect(descending[0].events.map((e) => e.external_id)).toEqual([11, 12, 10, 13]);
  });

  it('formats times in Lisbon time and treats both 23:59 start and 23:59 end as no time', () => {
    expect(
      formatEventTimeLisbon({
        start_time: '15:00:00',
        end_time: '23:59:00',
        all_day: false,
        post_plenary: false,
      })
    ).toBe('15:00 (hora de Lisboa)');

    expect(
      formatEventTimeLisbon({
        start_time: '23:59:00',
        end_time: '23:59:00',
        all_day: false,
        post_plenary: false,
      })
    ).toBe('Sem hora marcada');

    expect(
      formatEventTimeLisbon({
        start_time: '11:00:00',
        end_time: '13:00:00',
        all_day: false,
        post_plenary: false,
      })
    ).toBe('11:00–13:00 (hora de Lisboa)');

    expect(
      formatEventTimeLisbon({
        start_time: null,
        end_time: null,
        all_day: false,
        post_plenary: false,
      })
    ).toBe('Sem hora marcada');

    expect(
      formatEventTimeLisbon({
        start_time: null,
        end_time: null,
        all_day: true,
        post_plenary: false,
      })
    ).toBe('Todo o dia (hora de Lisboa)');
  });

  it('labels Hoje, Amanhã and Ontem in day headings', () => {
    expect(formatLisbonDayHeading('2026-12-29', '2026-12-29')).toMatch(/^Hoje · /);
    expect(formatLisbonDayHeading('2026-12-30', '2026-12-29')).toMatch(/^Amanhã · /);
    expect(formatLisbonDayHeading('2026-12-28', '2026-12-29')).toMatch(/^Ontem · /);
    expect(addDaysIso('2026-12-29', 6)).toBe('2027-01-04');
  });

  it('chooses the Monday–Sunday week to export for upcoming and recess periods', () => {
    // When there is an event in the current Mon–Sun week (2026-12-28..2027-01-03)
    expect(
      getExportWeekBounds([makeEvent({ event_date: '2026-12-29' })], '2026-12-29', 'upcoming')
    ).toEqual({ monday: '2026-12-28', sunday: '2027-01-03' });

    // During recess (no events in current week), uses Mon–Sun of first scheduled event (2027-01-06 -> Jan 4..10)
    expect(
      getExportWeekBounds([makeEvent({ event_date: '2027-01-06' })], '2026-12-29', 'upcoming')
    ).toEqual({ monday: '2027-01-04', sunday: '2027-01-10' });

    // Past mode uses Mon–Sun of most recent past event
    expect(
      getExportWeekBounds([makeEvent({ event_date: '2026-12-17' })], '2026-12-29', 'past')
    ).toEqual({ monday: '2026-12-14', sunday: '2026-12-20' });
  });

  it('tracks both 7-day file staleness and 3-day sync staleness', () => {
    const now = new Date('2026-12-29T12:00:00Z');

    const fresh = getAgendaFreshness(
      { last_synced_at: '2026-12-29T07:00:00Z', last_changed_at: '2026-12-22T12:00:00Z' },
      now
    );
    expect(fresh.unchangedDays).toBe(7);
    expect(fresh.isStale).toBe(false);
    expect(fresh.syncAgeDays).toBe(0);
    expect(fresh.isSyncStale).toBe(false);

    const staleBoth = getAgendaFreshness(
      { last_synced_at: '2026-12-25T07:00:00Z', last_changed_at: '2026-12-21T11:00:00Z' },
      now
    );
    expect(staleBoth.unchangedDays).toBe(8);
    expect(staleBoth.isStale).toBe(true);
    expect(staleBoth.syncAgeDays).toBe(4);
    expect(staleBoth.isSyncStale).toBe(true);

    const missing = getAgendaFreshness(null, now);
    expect(missing.lastSyncedAt).toBeNull();
    expect(missing.isStale).toBe(false);
    expect(missing.isSyncStale).toBe(false);
  });

  it('detects past vs upcoming events in Europe/Lisbon time', () => {
    expect(
      isAgendaEventPastInLisbon(
        { event_date: '2027-01-06', end_time: null },
        '2027-01-07',
        '10:00:00'
      )
    ).toBe(true);
    expect(
      isAgendaEventPastInLisbon(
        { event_date: '2027-01-07', end_time: null },
        '2027-01-07',
        '20:00:00'
      )
    ).toBe(false);
    expect(
      isAgendaEventPastInLisbon(
        { event_date: '2027-01-07', end_time: '23:59:00' },
        '2027-01-07',
        '20:00:00'
      )
    ).toBe(false);
    expect(
      isAgendaEventPastInLisbon(
        { event_date: '2027-01-07', end_time: '13:00:00' },
        '2027-01-07',
        '14:00:00'
      )
    ).toBe(true);
    expect(
      isAgendaEventPastInLisbon(
        { event_date: '2027-01-08', end_time: '13:00:00' },
        '2027-01-07',
        '14:00:00'
      )
    ).toBe(false);
  });

  it('detects missing table errors and quotes PostgREST patterns safely', () => {
    expect(isMissingTableError({ code: '42P01', message: 'relation does not exist' })).toBe(true);
    expect(isMissingTableError({ code: 'PGRST205', message: 'Could not find the table' })).toBe(
      true
    );
    expect(isMissingTableError({ status: 404 })).toBe(true);
    expect(isMissingTableError({ code: '500', message: 'timeout' })).toBe(false);
    expect(quotePostgrestValue('a,b "c"')).toBe('"a,b \\"c\\""');
  });
});

describe('formatLisbonCompactDate', () => {
  it('writes the day and a short month the same way on every runtime', () => {
    expect(formatLisbonCompactDate('2027-01-04')).toBe('4 de jan');
    expect(formatLisbonCompactDate('2026-12-28')).toBe('28 de dez');
  });

  it('returns the input when it is not a date', () => {
    expect(formatLisbonCompactDate('sem data')).toBe('sem data');
  });
});
