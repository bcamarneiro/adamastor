import { describe, expect, it } from 'vitest';
import { CORRECTIONS, sortCorrectionsNewestFirst } from './corrections';

describe('CORRECTIONS errata log', () => {
  it('contains verified entries with ISO dates and GitHub links', () => {
    expect(CORRECTIONS.length).toBeGreaterThan(0);

    for (const entry of CORRECTIONS) {
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.title.length).toBeGreaterThan(5);
      expect(entry.whatWasWrong.length).toBeGreaterThan(10);
      expect(entry.whatChanged.length).toBeGreaterThan(10);
      expect(entry.referenceUrl).toMatch(
        /^https:\/\/github\.com\/bcamarneiro\/debaixo-dolho\/(pull\/\d+|commit\/[0-9a-f]{40})$/
      );
      expect(entry.referenceLabel.length).toBeGreaterThan(2);
    }
  });

  it('sorts entries newest first without mutating the input array', () => {
    const sample = [
      { ...CORRECTIONS[0], date: '2026-12-01' },
      { ...CORRECTIONS[0], date: '2026-12-29' },
      { ...CORRECTIONS[0], date: '2026-12-15' },
    ];

    const sorted = sortCorrectionsNewestFirst(sample);
    expect(sorted.map((e) => e.date)).toEqual(['2026-12-29', '2026-12-15', '2026-12-01']);
    expect(sample.map((e) => e.date)).toEqual(['2026-12-01', '2026-12-29', '2026-12-15']);
  });

  it('only records public-facing fixes with accurate commit references', () => {
    // PR #366 only fixed local/CI seed.sql and must not appear in public errata
    expect(CORRECTIONS.some((e) => e.referenceUrl.endsWith('/pull/366'))).toBe(false);

    // Parliamentary mission counted as attendance is commit b004618 (2026-12-05)
    const missionEntry = CORRECTIONS.find((e) => e.title.includes('Missão parlamentar'));
    expect(missionEntry?.date).toBe('2026-12-05');
    expect(missionEntry?.referenceUrl).toContain('b004618');
  });

  it('handles an empty list', () => {
    expect(sortCorrectionsNewestFirst([])).toEqual([]);
  });
});
