import { describe, expect, it } from 'vitest';
import {
  type AgendaEvent,
  addDaysIso,
  formatEventTimeLisbon,
  formatLisbonDayHeading,
  getAgendaFreshness,
  groupAgendaByDay,
  isMissingTableError,
  quotePostgrestValue,
  selectWeekEvents,
  todayInLisbon,
} from './agenda';

function makeEvent(overrides: Partial<AgendaEvent>): AgendaEvent {
  return {
    external_id: 1,
    event_date: '2027-01-06',
    end_date: '2027-01-06',
    start_time: '15:00:00',
    end_time: '23:59:00',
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
    summary: null,
    initiative_external_ids: [],
    legislature: 'XVII',
    order_value: 0,
    ...overrides,
  };
}

describe('agenda helpers', () => {
  it('computes todayInLisbon using Europe/Lisbon time zone', () => {
    // 23:30 UTC on July 1 is 00:30 WEST (July 2) in Lisbon
    expect(todayInLisbon(new Date('2026-07-01T23:30:00Z'))).toBe('2026-07-02');
    // 23:30 UTC on December 29 is 23:30 WET (still Dec 29) in Lisbon
    expect(todayInLisbon(new Date('2026-12-29T23:30:00Z'))).toBe('2026-12-29');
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
    // Within a past day, plenary still comes first then by time
    expect(descending[0].events.map((e) => e.external_id)).toEqual([11, 12, 10, 13]);
  });

  it('formats times in Lisbon time and hides the 23:59 sentinel end time', () => {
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

  it('selects the filtered week window and falls back to the next scheduled week during recess', () => {
    const events = [
      makeEvent({ external_id: 1, event_date: '2027-01-06' }),
      makeEvent({ external_id: 2, event_date: '2027-01-08' }),
      makeEvent({ external_id: 3, event_date: '2027-01-15' }),
    ];

    const fromRecess = selectWeekEvents(events, '2026-12-29', 'upcoming');
    expect(fromRecess.startDate).toBe('2027-01-06');
    expect(fromRecess.endDate).toBe('2027-01-12');
    expect(fromRecess.events.map((e) => e.external_id)).toEqual([1, 2]);
  });

  it('flags agenda stale only when last_changed_at is older than 7 days', () => {
    const now = new Date('2026-12-29T12:00:00Z');

    const fresh = getAgendaFreshness(
      { last_synced_at: '2026-12-29T07:00:00Z', last_changed_at: '2026-12-22T12:00:00Z' },
      now
    );
    expect(fresh.unchangedDays).toBe(7);
    expect(fresh.isStale).toBe(false);

    const stale = getAgendaFreshness(
      { last_synced_at: '2026-12-29T07:00:00Z', last_changed_at: '2026-12-21T11:00:00Z' },
      now
    );
    expect(stale.unchangedDays).toBe(8);
    expect(stale.isStale).toBe(true);

    const missing = getAgendaFreshness(null, now);
    expect(missing.lastSyncedAt).toBeNull();
    expect(missing.isStale).toBe(false);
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
