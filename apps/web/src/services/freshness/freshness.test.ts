import { describe, expect, it } from 'vitest';
import { formatPortugueseDate, getFreshness, STALE_AFTER_DAYS } from './freshness';

const NOW = new Date('2026-12-05T10:00:00Z');

describe('getFreshness', () => {
  it('returns null when there are no timestamps', () => {
    expect(getFreshness([], NOW)).toBeNull();
    expect(getFreshness([null, undefined, 'not a date'], NOW)).toBeNull();
  });

  it('uses the most recent timestamp', () => {
    const f = getFreshness(['2026-12-01T07:00:00Z', '2026-12-04T07:30:00Z', null], NOW);
    expect(f?.lastSyncedAt.toISOString()).toBe('2026-12-04T07:30:00.000Z');
    expect(f?.ageDays).toBe(1);
    expect(f?.isStale).toBe(false);
  });

  it(`is not stale at exactly ${STALE_AFTER_DAYS} days`, () => {
    const f = getFreshness(['2026-12-02T10:00:00Z'], NOW);
    expect(f?.ageDays).toBe(STALE_AFTER_DAYS);
    expect(f?.isStale).toBe(false);
  });

  it('is stale after the threshold (the July outage)', () => {
    const f = getFreshness(['2026-07-12T08:26:10.926+00:00'], NOW);
    expect(f?.ageDays).toBe(146);
    expect(f?.isStale).toBe(true);
  });

  it('never reports a negative age for clock skew', () => {
    expect(getFreshness(['2026-12-05T11:00:00Z'], NOW)?.ageDays).toBe(0);
  });
});

describe('formatPortugueseDate', () => {
  it('formats in European Portuguese', () => {
    expect(formatPortugueseDate(new Date('2026-07-12T08:26:10Z'))).toBe('12 de julho de 2026');
  });
});
