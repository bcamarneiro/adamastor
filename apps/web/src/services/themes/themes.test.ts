import { COMMITTEE_RULES, MINISTRY_RULES, OTHER_THEME, OTHER_THEME_NAME, THEMES } from 'shared';
import { describe, expect, it } from 'vitest';
import {
  countsOf,
  findThemeInfo,
  formatThemeCount,
  sortItemThemes,
  summariseThemeCounts,
  type ThemeCountsRow,
  themePath,
  themeRule,
  themesMethodologyMarkdown,
} from './themes';

const row = (theme: string, counts: Partial<ThemeCountsRow> = {}): ThemeCountsRow => ({
  theme,
  legislature: 17,
  initiatives: 0,
  votes: 0,
  diplomas: 0,
  petitions: 0,
  questions: 0,
  classified_at: '2026-12-30T07:00:00Z',
  ...counts,
});

describe('summariseThemeCounts', () => {
  it('is null when nothing was classified, so the page says "sem dados"', () => {
    expect(summariseThemeCounts([])).toBeNull();
  });

  it('keeps a real zero apart from a kind that has no data at all', () => {
    const summary = summariseThemeCounts([
      row('habitacao', { initiatives: 103, votes: 90 }),
      row('saude', { initiatives: 290 }),
      row(OTHER_THEME, { initiatives: 232 }),
    ]);

    // Votes exist for some theme, so health really has none.
    expect(countsOf(summary, 'saude').votes).toBe(0);
    expect(countsOf(summary, 'habitacao').votes).toBe(90);
    // No theme has a petition: petitions were never classified.
    expect(countsOf(summary, 'habitacao').petitions).toBeNull();
    // A theme without a row still gets counts for the kinds that have data.
    expect(countsOf(summary, 'cultura')).toEqual({
      initiatives: 0,
      votes: 0,
      diplomas: null,
      petitions: null,
      questions: null,
    });
    expect(countsOf(summary, OTHER_THEME).initiatives).toBe(232);
  });

  it('reports the latest classification date', () => {
    const summary = summariseThemeCounts([
      row('saude', { initiatives: 1, classified_at: '2026-12-29T07:00:00Z' }),
      row('cultura', { initiatives: 1, classified_at: '2026-12-30T07:00:00Z' }),
      row('defesa', { initiatives: 1, classified_at: null }),
    ]);
    expect(summary?.classifiedAt).toBe('2026-12-30T07:00:00Z');
  });

  it('gives unknown counts when there is no summary', () => {
    expect(countsOf(null, 'saude').initiatives).toBeNull();
  });
});

describe('formatThemeCount', () => {
  it('never writes zero for unknown', () => {
    expect(formatThemeCount(null)).toBe('sem dados');
    expect(formatThemeCount(undefined)).toBe('sem dados');
    expect(formatThemeCount(0)).toBe('0');
  });
});

describe('theme lookups', () => {
  it('finds a theme and the catch-all by the id in the address', () => {
    expect(findThemeInfo('habitacao')?.name).toBe('Habitação');
    expect(findThemeInfo(OTHER_THEME)?.name).toBe(OTHER_THEME_NAME);
    expect(findThemeInfo('nao-existe')).toBeUndefined();
    expect(themePath('habitacao')).toBe('/temas/habitacao');
  });

  it('lists the themes alphabetically, never by activity', () => {
    const names = THEMES.map((theme) => theme.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt')));
  });

  it('orders the labels of an item like the list and drops unknown ids', () => {
    const sorted = sortItemThemes([
      { theme: OTHER_THEME, official_signal: null, keyword: null },
      { theme: 'saude', official_signal: null, keyword: 'hospitais' },
      { theme: 'antigo', official_signal: null, keyword: null },
      { theme: 'habitacao', official_signal: '8460', keyword: 'rendas' },
    ]);
    expect(sorted.map((item) => item.theme)).toEqual(['habitacao', 'saude', OTHER_THEME]);
  });
});

describe('themeRule', () => {
  it('says which committee, portfolio and words give housing', () => {
    const rule = themeRule('habitacao');
    const committee = COMMITTEE_RULES.find((candidate) => candidate.id === '8460');

    expect(rule.committees.map((source) => source.name)).toEqual([committee?.name]);
    // The committee also handles transport, which is what it gives when the title names neither.
    expect(rule.committees[0].sharedWith).toEqual(['Transportes e obras públicas']);
    expect(rule.committees[0].isFallback).toBe(false);
    expect(themeRule('transportes').committees[0].isFallback).toBe(true);
    expect(rule.portfolios.length).toBeGreaterThan(0);
    expect(rule.keywords).toContain('arrendamento');
  });

  it('has no rule for the catch-all', () => {
    expect(themeRule(OTHER_THEME)).toEqual({ committees: [], portfolios: [], keywords: [] });
  });
});

describe('themesMethodologyMarkdown', () => {
  const markdown = themesMethodologyMarkdown();

  it('publishes every committee, portfolio, theme and keyword of the classifier', () => {
    for (const rule of COMMITTEE_RULES) expect(markdown).toContain(`| ${rule.name} |`);
    for (const rule of MINISTRY_RULES) expect(markdown).toContain(`| ${rule.portfolio} |`);
    for (const theme of THEMES) {
      expect(markdown).toContain(`| ${theme.name} | ${theme.keywords.join(', ')} |`);
    }
  });

  it('opens with the heading the "Como classificamos" links point to', () => {
    expect(markdown.startsWith('## Temas\n')).toBe(true);
    expect(markdown).toContain(OTHER_THEME_NAME);
  });
});
