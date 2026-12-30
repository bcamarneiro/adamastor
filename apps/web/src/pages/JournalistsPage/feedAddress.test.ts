import { OTHER_THEME, THEMES } from 'shared';
import { describe, expect, it } from 'vitest';
import {
  MAX_SEARCH_LENGTH,
  MIN_SEARCH_LENGTH,
  matchFeedRequest,
  ministrySlug,
} from '@/lib/feeds/routes';
import { withoutQuery } from '@/lib/withoutQuery';
import {
  buildDeputyFeedUrl,
  buildFixedFeedUrl,
  buildMinistryFeedUrl,
  buildSearchFeedUrl,
  buildThemeFeedUrl,
  FIXED_FEEDS,
  JOURNALIST_QUESTIONS,
  sortMinistryNames,
} from './feedAddress';

const SAMPLE_UUID = '11111111-2222-4333-8444-555555555555';

describe('feedAddress builders', () => {
  it('builds fixed feed URLs that are all accepted by matchFeedRequest', () => {
    for (const feed of FIXED_FEEDS) {
      const url = buildFixedFeedUrl(feed.kind);
      const match = matchFeedRequest(new Request(url));
      expect(match, url).toEqual({ ok: true, route: { kind: feed.kind } });
    }
  });

  it('builds a valid theme feed URL for every published theme and outros', () => {
    for (const theme of THEMES) {
      const url = buildThemeFeedUrl(theme.id);
      expect(url).not.toBeNull();
      const match = matchFeedRequest(new Request(url as string));
      expect(match, theme.id).toEqual({
        ok: true,
        route: { kind: 'theme', themeId: theme.id },
      });
    }

    const otherUrl = buildThemeFeedUrl(OTHER_THEME);
    expect(otherUrl).not.toBeNull();
    expect(matchFeedRequest(new Request(otherUrl as string))).toEqual({
      ok: true,
      route: { kind: 'theme', themeId: OTHER_THEME },
    });

    expect(buildThemeFeedUrl('')).toBeNull();
    expect(buildThemeFeedUrl('tema-que-nao-existe')).toBeNull();
    expect(buildThemeFeedUrl('Saude_1')).toBeNull();
  });

  it('builds ministry overdue-question feed URLs using ministrySlug and validates against matchFeedRequest', () => {
    const samples = [
      'Ministra da Saúde',
      'Ministro de Estado e das Finanças',
      'Ministra do Trabalho, Solidariedade e Segurança Social',
      'Ministro das Infraestruturas e Habitação',
    ];

    for (const name of samples) {
      const url = buildMinistryFeedUrl(name);
      expect(url, name).not.toBeNull();
      expect(url).toContain(`/feeds/perguntas/prazo-ultrapassado/${ministrySlug(name)}`);
      const match = matchFeedRequest(new Request(url as string));
      expect(match, name).toEqual({
        ok: true,
        route: { kind: 'overdue_questions', ministrySlug: ministrySlug(name) },
      });
    }

    expect(buildMinistryFeedUrl('')).toBeNull();
    expect(buildMinistryFeedUrl('!!!')).toBeNull();
    expect(buildMinistryFeedUrl('a'.repeat(121))).toBeNull();

    // Single-letter lowercase slugs are accepted by matchFeedRequest (1..120 chars).
    const singleCharUrl = buildMinistryFeedUrl('A');
    expect(singleCharUrl).toBe(
      'https://debaixo-dolho.vercel.app/feeds/perguntas/prazo-ultrapassado/a'
    );
    expect(matchFeedRequest(new Request(singleCharUrl as string))).toEqual({
      ok: true,
      route: { kind: 'overdue_questions', ministrySlug: 'a' },
    });
  });

  it('builds deputy initiative feed URLs only for valid UUIDs and matches matchFeedRequest', () => {
    const url = buildDeputyFeedUrl(SAMPLE_UUID.toUpperCase());
    expect(url).not.toBeNull();
    expect(matchFeedRequest(new Request(url as string))).toEqual({
      ok: true,
      route: { kind: 'deputy_initiatives', deputyId: SAMPLE_UUID },
    });

    expect(buildDeputyFeedUrl('not-a-uuid')).toBeNull();
    expect(buildDeputyFeedUrl('')).toBeNull();
  });

  it('enforces MIN_SEARCH_LENGTH..MAX_SEARCH_LENGTH and produces URLs accepted by matchFeedRequest', () => {
    expect(buildSearchFeedUrl('')).toEqual({ status: 'empty' });
    expect(buildSearchFeedUrl('ab')).toEqual({
      status: 'too-short',
      min: MIN_SEARCH_LENGTH,
      length: 2,
    });
    expect(buildSearchFeedUrl('   ')).toEqual({
      status: 'too-short',
      min: MIN_SEARCH_LENGTH,
      length: 0,
    });
    expect(buildSearchFeedUrl('a'.repeat(MAX_SEARCH_LENGTH + 1))).toEqual({
      status: 'too-long',
      max: MAX_SEARCH_LENGTH,
      length: MAX_SEARCH_LENGTH + 1,
    });
    expect(buildSearchFeedUrl('água\u0000teste')).toEqual({ status: 'invalid-chars' });
    expect(buildSearchFeedUrl('linha\nnova')).toEqual({ status: 'invalid-chars' });

    const validInputs = [
      'a'.repeat(MIN_SEARCH_LENGTH),
      'a'.repeat(MAX_SEARCH_LENGTH),
      '  habitação   acessível  ',
      'SNS urgências',
      'IRS jovens 2026',
      'alojamento local & rendas',
    ];

    for (const raw of validInputs) {
      const result = buildSearchFeedUrl(raw);
      expect(result.status, raw).toBe('valid');
      if (result.status !== 'valid') continue;
      const match = matchFeedRequest(new Request(result.url));
      expect(match, raw).toEqual({
        ok: true,
        route: { kind: 'search', query: result.normalized },
      });
      // Analytics scrubbing removes the search query completely.
      expect(withoutQuery(result.url)).toBe('https://debaixo-dolho.vercel.app/feeds/pesquisa');
    }
  });

  it('deduplicates, filters invalid slugs, and sorts ministry names alphabetically in PT-PT', () => {
    expect(
      sortMinistryNames([
        'Ministro das Finanças',
        'Ministra da Saúde',
        'Ministra do Ambiente e Energia',
        'Ministra da Saúde',
        '!!!',
        '   ',
      ])
    ).toEqual(['Ministra da Saúde', 'Ministra do Ambiente e Energia', 'Ministro das Finanças']);
  });

  it('lists 5 to 7 concrete, neutral filtered questions', () => {
    expect(JOURNALIST_QUESTIONS.length).toBeGreaterThanOrEqual(5);
    expect(JOURNALIST_QUESTIONS.length).toBeLessThanOrEqual(7);
    for (const item of JOURNALIST_QUESTIONS) {
      expect(item.to.startsWith('/')).toBe(true);
      expect(item.to).toContain('?');
    }
  });
});
