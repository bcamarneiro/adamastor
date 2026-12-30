import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CURRENT_LEGISLATURE, THEMES } from 'shared';
import { describe, expect, it } from 'vitest';
import { LEGISLATURE } from './builders';
import {
  getFeedThemeInfo,
  MAX_SEARCH_LENGTH,
  MIN_SEARCH_LENGTH,
  matchFeedRequest,
  ministrySlug,
  OTHER_THEME_ID,
} from './routes';

const UUID = '11111111-2222-4333-8444-555555555555';

function req(urlPath: string): Request {
  return new Request(`https://debaixo-dolho.vercel.app${urlPath}`);
}

describe('ministrySlug', () => {
  it('folds accents and punctuation into clean URL slugs', () => {
    expect(ministrySlug('Ministra da Saúde')).toBe('ministra-da-saude');
    expect(ministrySlug('Ministra do Trabalho, Solidariedade e Segurança Social')).toBe(
      'ministra-do-trabalho-solidariedade-e-seguranca-social'
    );
    expect(ministrySlug('Ministro de Estado e das Finanças')).toBe(
      'ministro-de-estado-e-das-financas'
    );
  });
});

describe('shared package alignment', () => {
  it('stays aligned with CURRENT_LEGISLATURE and published THEMES', () => {
    expect(LEGISLATURE).toBe(CURRENT_LEGISLATURE);
    for (const theme of THEMES) {
      expect(getFeedThemeInfo(theme.id)?.name).toBe(theme.name);
    }
    expect(getFeedThemeInfo(OTHER_THEME_ID)).not.toBeNull();
  });
});

describe('matchFeedRequest', () => {
  it('matches every feed route directly and via Vercel rewrite query parameter', () => {
    expect(matchFeedRequest(req('/feeds/index.json'))).toEqual({
      ok: true,
      route: { kind: 'index' },
    });
    expect(matchFeedRequest(req('/feeds/votacoes'))).toEqual({
      ok: true,
      route: { kind: 'votes' },
    });
    expect(matchFeedRequest(req('/feeds/votacoes/'))).toEqual({
      ok: true,
      route: { kind: 'votes' },
    });
    expect(matchFeedRequest(req('/feeds/temas/habitacao'))).toEqual({
      ok: true,
      route: { kind: 'theme', themeId: 'habitacao' },
    });
    expect(matchFeedRequest(req('/feeds/temas/outros'))).toEqual({
      ok: true,
      route: { kind: 'theme', themeId: 'outros' },
    });
    expect(matchFeedRequest(req('/feeds/leis'))).toEqual({
      ok: true,
      route: { kind: 'laws' },
    });
    expect(matchFeedRequest(req('/feeds/vetos'))).toEqual({
      ok: true,
      route: { kind: 'vetoes' },
    });
    expect(matchFeedRequest(req('/feeds/perguntas/prazo-ultrapassado/ministra-da-saude'))).toEqual({
      ok: true,
      route: { kind: 'overdue_questions', ministrySlug: 'ministra-da-saude' },
    });
    expect(matchFeedRequest(req(`/feeds/deputado/${UUID.toUpperCase()}/iniciativas`))).toEqual({
      ok: true,
      route: { kind: 'deputy_initiatives', deputyId: UUID },
    });
    expect(
      matchFeedRequest(req('/feeds/pesquisa?q=%20habita%C3%A7%C3%A3o%20%20social%20'))
    ).toEqual({
      ok: true,
      route: { kind: 'search', query: 'habitação social' },
    });

    // Rewritten form used by Vercel
    expect(matchFeedRequest(req('/api/feeds?path=/feeds/pesquisa&q=sa%C3%BAde'))).toEqual({
      ok: true,
      route: { kind: 'search', query: 'saúde' },
    });
    expect(matchFeedRequest(req('/api/feeds?path=%2Ffeeds%2Ftemas%2Fsaude'))).toEqual({
      ok: true,
      route: { kind: 'theme', themeId: 'saude' },
    });
  });

  it('rejects bad theme, deputy, ministry, and unknown feed paths with 400 or 404', () => {
    expect(matchFeedRequest(req('/feeds/temas'))).toMatchObject({ ok: false, status: 400 });
    expect(matchFeedRequest(req('/feeds/temas/Saude_1'))).toMatchObject({ ok: false, status: 400 });
    expect(matchFeedRequest(req('/feeds/temas/inexistente'))).toMatchObject({
      ok: false,
      status: 404,
    });
    expect(matchFeedRequest(req('/feeds/temas/constructor'))).toMatchObject({
      ok: false,
      status: 404,
    });

    expect(matchFeedRequest(req('/feeds/deputado/not-a-uuid/iniciativas'))).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(matchFeedRequest(req(`/feeds/deputado/${UUID}/votacoes`))).toMatchObject({
      ok: false,
      status: 404,
    });

    expect(matchFeedRequest(req('/feeds/perguntas/prazo-ultrapassado/A'))).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(matchFeedRequest(req('/feeds/perguntas/prazo-ultrapassado/Saude_1'))).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(matchFeedRequest(req('/feeds/perguntas/outro/ministra-da-saude'))).toMatchObject({
      ok: false,
      status: 404,
    });

    expect(matchFeedRequest(req('/feeds'))).toMatchObject({ ok: false, status: 404 });
    expect(matchFeedRequest(req('/feeds/nao-existe'))).toMatchObject({ ok: false, status: 404 });
    expect(matchFeedRequest(req('/feeds/%E0%A4%A'))).toMatchObject({ ok: false, status: 400 });
  });

  it('enforces search length (3 to 80 chars) and control-char rejection without echoing input', () => {
    expect(matchFeedRequest(req('/feeds/pesquisa'))).toMatchObject({ ok: false, status: 400 });
    expect(matchFeedRequest(req('/feeds/pesquisa?q=ab'))).toMatchObject({ ok: false, status: 400 });
    expect(matchFeedRequest(req('/feeds/pesquisa?q=%20%20%20'))).toMatchObject({
      ok: false,
      status: 400,
    });

    const minOk = 'a'.repeat(MIN_SEARCH_LENGTH);
    const maxOk = 'a'.repeat(MAX_SEARCH_LENGTH);
    const tooLong = `segredo-${'x'.repeat(MAX_SEARCH_LENGTH)}`;

    expect(matchFeedRequest(req(`/feeds/pesquisa?q=${minOk}`))).toEqual({
      ok: true,
      route: { kind: 'search', query: minOk },
    });
    expect(matchFeedRequest(req(`/feeds/pesquisa?q=${maxOk}`))).toEqual({
      ok: true,
      route: { kind: 'search', query: maxOk },
    });

    const longError = matchFeedRequest(req(`/feeds/pesquisa?q=${tooLong}`));
    expect(longError).toMatchObject({ ok: false, status: 400 });
    if (!longError.ok) {
      expect(longError.message).not.toContain('segredo');
    }

    const ctrlError = matchFeedRequest(req('/feeds/pesquisa?q=agua%00secreta'));
    expect(ctrlError).toMatchObject({ ok: false, status: 400 });
    if (!ctrlError.ok) {
      expect(ctrlError.message).not.toContain('secreta');
    }
  });
});

describe('vercel.json routing for /feeds/*', () => {
  const config = JSON.parse(readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
  };

  it('routes /feeds/:path* to /api/feeds before the SPA fallback', () => {
    const feedIndex = config.rewrites.findIndex((rule) => rule.source === '/feeds/:path*');
    const fallbackIndex = config.rewrites.findIndex((rule) => rule.source === '/((?!api/).*)');

    expect(feedIndex).toBeGreaterThanOrEqual(0);
    expect(fallbackIndex).toBe(config.rewrites.length - 1);
    expect(feedIndex).toBeLessThan(fallbackIndex);
    expect(config.rewrites[feedIndex].destination).toBe('/api/feeds?path=/feeds/:path*');
  });

  it('does not let any earlier rewrite shadow /feeds/* paths', () => {
    const feedIndex = config.rewrites.findIndex((rule) => rule.source === '/feeds/:path*');
    const earlier = config.rewrites.slice(0, feedIndex);
    for (const rule of earlier) {
      expect(rule.source.startsWith('/feeds')).toBe(false);
      expect(rule.source).not.toContain('feeds');
    }
  });
});
