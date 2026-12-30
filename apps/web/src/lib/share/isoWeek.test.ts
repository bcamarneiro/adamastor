import { describe, expect, it } from 'vitest';
import {
  comingAgendaRange,
  formatIsoWeekRange,
  isoWeekBounds,
  isoWeekOfDate,
  isoWeekOfInstantInLisbon,
  isoWeeksInYear,
  isValidIsoWeek,
  nextIsoWeek,
  parseIsoWeek,
  previousIsoWeek,
} from './isoWeek';

describe('ISO week helpers (Europe/Lisbon, Monday–Sunday)', () => {
  describe('year change and ISO week 53', () => {
    it('identifies 52-week and 53-week years accurately', () => {
      expect(isoWeeksInYear(2020)).toBe(53);
      expect(isoWeeksInYear(2025)).toBe(52);
      expect(isoWeeksInYear(2026)).toBe(53);
      expect(isoWeeksInYear(2027)).toBe(52);
    });

    it('rejects week 53 in 52-week years and accepts it in 53-week years', () => {
      expect(isValidIsoWeek('2025-W53')).toBe(false);
      expect(parseIsoWeek('2025-W53')).toBeNull();
      expect(isValidIsoWeek('2026-W53')).toBe(true);
      expect(isValidIsoWeek('2020-W53')).toBe(true);
      expect(isValidIsoWeek('2026-W00')).toBe(false);
      expect(isValidIsoWeek('2026-W54')).toBe(false);
      expect(isValidIsoWeek('2026-51')).toBe(false);
      expect(isValidIsoWeek('invalid')).toBe(false);
    });

    it('computes Monday–Sunday bounds across year boundaries', () => {
      // 2025-W52 ends Sunday 2025-12-28; 2026-W01 starts Monday 2025-12-29.
      expect(isoWeekBounds('2025-W52')).toEqual({ monday: '2025-12-22', sunday: '2025-12-28' });
      expect(isoWeekBounds('2026-W01')).toEqual({ monday: '2025-12-29', sunday: '2026-01-04' });

      // 2026 has 53 ISO weeks: W53 spans Dec 28, 2026 to Jan 3, 2027.
      expect(isoWeekBounds('2026-W53')).toEqual({ monday: '2026-12-28', sunday: '2027-01-03' });
      expect(isoWeekBounds('2027-W01')).toEqual({ monday: '2027-01-04', sunday: '2027-01-10' });
    });

    it('maps dates around year transitions to the right ISO week', () => {
      expect(isoWeekOfDate('2025-12-28')).toBe('2025-W52');
      expect(isoWeekOfDate('2025-12-29')).toBe('2026-W01');
      expect(isoWeekOfDate('2026-01-04')).toBe('2026-W01');
      expect(isoWeekOfDate('2026-01-05')).toBe('2026-W02');
      expect(isoWeekOfDate('2026-12-28')).toBe('2026-W53');
      expect(isoWeekOfDate('2026-12-31')).toBe('2026-W53');
      expect(isoWeekOfDate('2027-01-01')).toBe('2026-W53');
      expect(isoWeekOfDate('2027-01-03')).toBe('2026-W53');
      expect(isoWeekOfDate('2027-01-04')).toBe('2027-W01');
    });

    it('steps previous and next across year change and week 53', () => {
      expect(previousIsoWeek('2026-W01')).toBe('2025-W52');
      expect(nextIsoWeek('2025-W52')).toBe('2026-W01');

      expect(nextIsoWeek('2026-W52')).toBe('2026-W53');
      expect(nextIsoWeek('2026-W53')).toBe('2027-W01');
      expect(previousIsoWeek('2027-W01')).toBe('2026-W53');
      expect(previousIsoWeek('2026-W53')).toBe('2026-W52');
    });
  });

  describe('daylight saving time in Europe/Lisbon', () => {
    it('keeps Monday–Sunday bounds exact across spring-forward and fall-back weeks', () => {
      // 2026-03-29: Lisbon springs forward (01:00 WET -> 02:00 WEST, 23h day).
      expect(isoWeekBounds('2026-W13')).toEqual({ monday: '2026-03-23', sunday: '2026-03-29' });
      expect(isoWeekBounds('2026-W14')).toEqual({ monday: '2026-03-30', sunday: '2026-04-05' });
      expect(nextIsoWeek('2026-W13')).toBe('2026-W14');
      expect(previousIsoWeek('2026-W14')).toBe('2026-W13');

      // 2026-10-25: Lisbon falls back (02:00 WEST -> 01:00 WET, 25h day).
      expect(isoWeekBounds('2026-W43')).toEqual({ monday: '2026-10-19', sunday: '2026-10-25' });
      expect(isoWeekBounds('2026-W44')).toEqual({ monday: '2026-10-26', sunday: '2026-11-01' });
      expect(nextIsoWeek('2026-W43')).toBe('2026-W44');
      expect(previousIsoWeek('2026-W44')).toBe('2026-W43');
    });

    it('resolves instants near Sunday midnight using Lisbon DST offset, not UTC', () => {
      // During summer time (WEST = UTC+1), Sunday 23:30 UTC is already Monday 00:30 in Lisbon.
      expect(isoWeekOfInstantInLisbon(new Date('2026-03-29T23:30:00Z'))).toBe('2026-W14');
      // Still Sunday 23:30 WEST (22:30 UTC) stays in W13.
      expect(isoWeekOfInstantInLisbon(new Date('2026-03-29T22:30:00Z'))).toBe('2026-W13');

      // After falling back to winter time (WET = UTC+0), Sunday 23:30 UTC is still Sunday in Lisbon.
      expect(isoWeekOfInstantInLisbon(new Date('2026-10-25T23:30:00Z'))).toBe('2026-W43');
      // Monday 00:30 UTC in winter is Monday 00:30 in Lisbon -> W44.
      expect(isoWeekOfInstantInLisbon(new Date('2026-10-26T00:30:00Z'))).toBe('2026-W44');
    });
  });

  describe('coming agenda range', () => {
    const now = new Date('2026-12-30T11:00:00Z'); // Wednesday of 2026-W53

    it('starts today and ends next Sunday but one, also when the last votes are weeks old', () => {
      const range = { monday: '2026-12-30', sunday: '2027-01-10' };
      expect(comingAgendaRange('2026-W51', now)).toEqual(range);
      expect(comingAgendaRange('2026-W53', now)).toEqual(range);
    });

    it('reaches the week after a future week', () => {
      expect(comingAgendaRange('2027-W02', now)).toEqual({
        monday: '2026-12-30',
        sunday: '2027-01-24',
      });
    });

    it('uses the Lisbon day', () => {
      expect(comingAgendaRange('2026-W30', new Date('2026-07-26T23:30:00Z'))?.monday).toBe(
        '2026-07-27'
      );
    });
  });

  describe('Portuguese week range formatting', () => {
    it('formats same-month, cross-month, and cross-year ranges', () => {
      expect(formatIsoWeekRange('2026-W51')).toBe('14 a 20 de dezembro de 2026');
      expect(formatIsoWeekRange('2026-W14')).toBe('30 de março a 5 de abril de 2026');
      expect(formatIsoWeekRange('2026-W53')).toBe('28 de dezembro de 2026 a 3 de janeiro de 2027');
      expect(formatIsoWeekRange('2025-W53')).toBeNull();
    });
  });
});
