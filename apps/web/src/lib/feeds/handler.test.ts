import { describe, expect, it, vi } from 'vitest';
import feedsEndpoint from '../../../api/feeds';
import { MAX_ENTRIES } from './atom';
import { CACHE_FEED, CACHE_SEARCH, handleFeedRequest } from './handler';
import type { FeedFetch } from './rest';

const ENV = {
  VITE_SUPABASE_URL: 'https://db.example.test',
  VITE_SUPABASE_ANON_KEY: 'anon-public-key',
};

const NOW = () => new Date('2026-04-10T12:00:00Z');
const DEPUTY_UUID = '11111111-2222-4333-8444-555555555555';

const FORBIDDEN_COLUMNS = ['work_score', 'grade', 'national_rank', 'district_rank', 'birth_date'];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function parseAtom(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const err = doc.querySelector('parsererror');
  expect(err, err?.textContent ?? 'Invalid XML').toBeNull();
  expect(doc.documentElement.tagName).toBe('feed');
  expect(doc.documentElement.getAttribute('xmlns')).toBe('http://www.w3.org/2005/Atom');
  return doc;
}

function assertNoForbiddenColumns(urls: string[]): void {
  for (const raw of urls) {
    const parsed = new URL(raw);
    const select = parsed.searchParams.get('select') ?? '';
    for (const column of FORBIDDEN_COLUMNS) {
      expect(select, `Forbidden column ${column} in ${raw}`).not.toContain(column);
    }
    if (parsed.pathname.endsWith('/rest/v1/petitions')) {
      expect(select.split(',').map((c) => c.trim())).not.toContain('author');
    }
  }
}

describe('handleFeedRequest — all Atom feeds and index.json', () => {
  it('serves /feeds/votacoes with party positions, links, caching, and well-formed XML', async () => {
    const calls: string[] = [];
    const fetchMock: FeedFetch = async (input) => {
      calls.push(input);
      const url = new URL(input);
      if (url.pathname.endsWith('/sync_state')) {
        return jsonResponse([{ last_synced_at: '2026-04-10T07:00:00Z' }]);
      }
      if (url.pathname.endsWith('/party_votes')) {
        return jsonResponse([
          {
            external_id: 'V-101',
            voted_at: '2026-04-08',
            result: 'approved',
            is_unanimous: false,
            parties_favor: ['PA', 'PB'],
            parties_against: ['PC'],
            parties_abstain: ['PD'],
            created_at: '2026-04-08T18:00:00Z',
            initiatives: {
              external_id: '300101',
              number: '12/XVII',
              type: 'J',
              type_desc: 'Projeto de Lei',
              title: 'Regime de arrendamento & proteção <especial>',
              source_url:
                'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=300101',
            },
          },
          {
            external_id: 'V-100',
            voted_at: '2026-04-05',
            result: 'rejected',
            is_unanimous: true,
            parties_favor: [],
            parties_against: [],
            parties_abstain: [],
            initiatives: {
              external_id: '300100',
              number: '11/XVII',
              type: 'R',
              type_desc: 'Projeto de Resolução',
              title: 'Recomendação sem detalhe de grupos',
              source_url: null,
            },
          },
        ]);
      }
      return jsonResponse([]);
    };

    const res = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/votacoes'),
      { env: ENV, fetch: fetchMock, now: NOW }
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/atom+xml; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe(CACHE_FEED);
    expect(res.headers.get('etag')).toMatch(/^"[A-Za-z0-9_-]{27}"$/);
    expect(res.headers.get('last-modified')).toBe('Wed, 08 Apr 2026 00:00:00 GMT');

    const xml = await res.text();
    expect(xml).not.toContain('<especial>');
    const doc = parseAtom(xml);
    const entries = doc.querySelectorAll('entry');
    expect(entries).toHaveLength(2);

    expect(entries[0].querySelector('id')?.textContent).toBe(
      'tag:debaixo-dolho.vercel.app,2026:votacao:V-101'
    );
    expect(entries[0].querySelector('title')?.textContent).toContain(
      'Regime de arrendamento & proteção <especial>'
    );
    expect(entries[0].querySelector('summary')?.textContent).toBe(
      'Votação a 08/04/2026 sobre Projeto de Lei n.º 12/XVII: Aprovado — a favor: PA, PB; contra: PC; abstenção: PD (posições por grupo parlamentar, XVII Legislatura; fonte: Assembleia da República).'
    );
    expect(entries[0].querySelector('link[rel="alternate"]')?.getAttribute('href')).toBe(
      'https://debaixo-dolho.vercel.app/votacoes/V-101'
    );
    expect(entries[0].querySelector('link[rel="via"]')?.getAttribute('href')).toBe(
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=300101'
    );

    expect(entries[1].querySelector('summary')?.textContent).toContain(
      'Rejeitado por unanimidade — os dados do Parlamento não dizem como votou cada grupo parlamentar'
    );
    assertNoForbiddenColumns(calls);
  });

  it('serves /feeds/temas/:id merging votes and initiatives newest-first and capping at 50', async () => {
    const calls: string[] = [];
    const voteRows = Array.from({ length: 35 }, (_, i) => ({
      external_id: `TV-${i}`,
      voted_at: `2026-03-${String((i % 28) + 1).padStart(2, '0')}`,
      result: 'approved',
      is_unanimous: false,
      parties_favor: ['PA'],
      parties_against: ['PB'],
      parties_abstain: [],
      initiative_external_id: `INI-V-${i}`,
      initiative_number: `${i}/XVII`,
      initiative_type: 'J',
      initiative_title: `Votação habitação ${i}`,
    }));
    const initiativeRows = Array.from({ length: 35 }, (_, i) => ({
      external_id: `TI-${i}`,
      number: `${i}/XVII`,
      type: 'J',
      type_desc: 'Projeto de Lei',
      title: `Iniciativa habitação ${i}`,
      status: i === 0 ? null : 'Em apreciação',
      submitted_at: i === 0 ? null : `2026-04-0${(i % 9) + 1}`,
    }));

    const fetchMock: FeedFetch = async (input) => {
      calls.push(input);
      const url = new URL(input);
      if (url.pathname.endsWith('/theme_vote_items')) return jsonResponse(voteRows);
      if (url.pathname.endsWith('/theme_initiative_items')) return jsonResponse(initiativeRows);
      if (url.pathname.endsWith('/sync_state')) {
        return jsonResponse([{ last_synced_at: '2026-04-10T07:00:00Z' }]);
      }
      return jsonResponse([]);
    };

    const res = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/temas/habitacao'),
      { env: ENV, fetch: fetchMock, now: NOW }
    );

    expect(res.status).toBe(200);
    const doc = parseAtom(await res.text());
    expect(doc.querySelector('feed > title')?.textContent).toBe(
      "Habitação: votações e iniciativas — Debaixo d'olho"
    );
    const entries = doc.querySelectorAll('entry');
    expect(entries).toHaveLength(MAX_ENTRIES);
    // April initiatives should sort ahead of March votes, and undated TI-0 should not appear first.
    expect(entries[0].querySelector('category')?.getAttribute('term')).toBe('iniciativa');
    expect(entries[0].querySelector('id')?.textContent).not.toBe(
      'tag:debaixo-dolho.vercel.app,2026:iniciativa:TI-0'
    );
    const categories = new Set(
      [...entries].map((entry) => entry.querySelector('category')?.getAttribute('term'))
    );
    expect(categories.has('iniciativa')).toBe(true);
    expect(categories.has('votacao')).toBe(true);
    // Single-letter initiative_type codes ('J') must be expanded to whole Portuguese words.
    const voteEntry = [...entries].find(
      (entry) => entry.querySelector('category')?.getAttribute('term') === 'votacao'
    );
    expect(voteEntry?.querySelector('title')?.textContent).toContain('Projeto de Lei n.º ');
    assertNoForbiddenColumns(calls);
  });

  it('serves /feeds/leis with published Lei and Lei Orgânica entries', async () => {
    const calls: string[] = [];
    const fetchMock: FeedFetch = async (input) => {
      calls.push(input);
      const url = new URL(input);
      if (url.pathname.endsWith('/diplomas')) {
        expect(url.searchParams.get('is_published_dr')).toBe('eq.true');
        expect(url.searchParams.get('superseded_by_external_id')).toBe('is.null');
        expect(url.searchParams.get('type')).toBe('in.("Lei","Lei Orgânica")');
        return jsonResponse([
          {
            external_id: 'D-201',
            type: 'Lei',
            number: '14',
            civil_year: 2026,
            title: 'Altera o Código do Trabalho',
            text_url: 'https://app.parlamento.pt/doc/lei-14',
            is_published_dr: true,
            published_at: '2026-04-02',
            dr_number: '65/2026',
            dr_type: 'DR I série',
            dr_url: 'https://diariodarepublica.pt/dr/detalhe/lei/14-2026',
            dar_published_at: '2026-03-20',
            dar_url: null,
            activity_date: '2026-04-02',
          },
        ]);
      }
      return jsonResponse([{ last_synced_at: '2026-04-10T07:00:00Z' }]);
    };

    const res = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/leis'),
      { env: ENV, fetch: fetchMock, now: NOW }
    );

    expect(res.status).toBe(200);
    const doc = parseAtom(await res.text());
    const entry = doc.querySelector('entry');
    expect(entry?.querySelector('title')?.textContent).toBe(
      'Lei n.º 14/2026 — Altera o Código do Trabalho'
    );
    expect(entry?.querySelector('summary')?.textContent).toBe(
      'Lei n.º 14/2026, publicada em DR I série n.º 65/2026 a 02/04/2026 (XVII Legislatura; fonte: Assembleia da República).'
    );
    expect(entry?.querySelector('link[rel="alternate"]')?.getAttribute('href')).toBe(
      'https://debaixo-dolho.vercel.app/diplomas/D-201'
    );
    expect(entry?.querySelector('link[rel="via"]')?.getAttribute('href')).toBe(
      'https://diariodarepublica.pt/dr/detalhe/lei/14-2026'
    );
    assertNoForbiddenColumns(calls);
  });

  it('serves /feeds/vetos from decree_processes with state, dates, and fallback links', async () => {
    const calls: string[] = [];
    const fetchMock: FeedFetch = async (input) => {
      calls.push(input);
      const url = new URL(input);
      if (url.pathname.endsWith('/decree_processes')) {
        expect(url.searchParams.get('is_vetoed')).toBe('eq.true');
        return jsonResponse([
          {
            decree_key: 'DEC-17',
            decree_external_id: 'DEC-17',
            legislature: 17,
            decree_number: '17',
            title: 'Regime de arrendamento urbano',
            version: 1,
            next_decree_key: null,
            law_external_id: null,
            initiative_external_ids: ['300999'],
            steps: [
              { kind: 'sent', date: '2026-03-01', court_ruling: null, url: null },
              {
                kind: 'veto_received',
                date: '2026-03-18',
                court_ruling: 'Acórdão n.º 12/2026',
                url: 'https://debates.parlamento.pt/dar/veto-17',
              },
              { kind: 'confirmation_voted', date: '2026-04-04', court_ruling: null, url: null },
            ],
            is_vetoed: true,
            is_promulgated: false,
            is_awaiting_promulgation: false,
            is_confirmed_after_veto: true,
            first_step_at: '2026-03-01',
            last_step_at: '2026-04-04',
          },
        ]);
      }
      return jsonResponse([{ last_synced_at: '2026-04-10T07:00:00Z' }]);
    };

    const res = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/vetos'),
      { env: ENV, fetch: fetchMock, now: NOW }
    );

    expect(res.status).toBe(200);
    const doc = parseAtom(await res.text());
    const entry = doc.querySelector('entry');
    expect(entry?.querySelector('id')?.textContent).toBe(
      'tag:debaixo-dolho.vercel.app,2026:veto:DEC-17'
    );
    expect(entry?.querySelector('published')?.textContent).toBe('2026-03-18T00:00:00Z');
    expect(entry?.querySelector('updated')?.textContent).toBe('2026-04-04T00:00:00Z');
    expect(entry?.querySelector('summary')?.textContent).toBe(
      'Veto presidencial registado a 18/03/2026 sobre Decreto da Assembleia da República n.º 17/XVII; estado: Vetado; confirmado pela Assembleia da República; acórdão referido: Acórdão n.º 12/2026 (XVII Legislatura; fonte: Assembleia da República).'
    );
    expect(entry?.querySelector('link[rel="alternate"]')?.getAttribute('href')).toBe(
      'https://debaixo-dolho.vercel.app/diplomas/DEC-17'
    );
    expect(entry?.querySelector('link[rel="via"]')?.getAttribute('href')).toBe(
      'https://debates.parlamento.pt/dar/veto-17'
    );
    assertNoForbiddenColumns(calls);
  });

  it('serves overdue questions for a ministry and returns 404 for unknown ministry slugs', async () => {
    const calls: string[] = [];
    const fetchMock: FeedFetch = async (input) => {
      calls.push(input);
      const url = new URL(input);
      if (url.pathname.endsWith('/rpc/get_government_questions_summary')) {
        return jsonResponse({
          byMinistry: [
            { entityName: 'Ministra da Saúde' },
            { entityName: 'Ministro das Finanças' },
          ],
        });
      }
      if (url.pathname.endsWith('/government_question_list_items')) {
        expect(url.searchParams.get('entity_name')).toBe('eq.Ministra da Saúde');
        expect(url.searchParams.get('answered_at')).toBe('is.null');
        expect(url.searchParams.get('deadline_date')).toBe('lt.2026-04-10');
        return jsonResponse([
          {
            id: 'q-addr-1',
            external_id: 'Q-50',
            number: '50',
            legislature_roman: 'XVII',
            session: 1,
            subject: 'Tempos de espera nas urgências',
            sent_at: '2026-02-01',
            deadline_date: '2026-03-03',
            is_extended: false,
            answered_at: null,
            entity_name: 'Ministra da Saúde',
            official_url:
              'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=Q-50',
          },
          {
            id: 'q-addr-2',
            external_id: 'Q-51',
            number: '51',
            legislature_roman: 'XVII',
            session: 1,
            subject: 'Falta de equipamento hospitalar',
            sent_at: '2026-01-15',
            deadline_date: '2026-03-16',
            is_extended: true,
            answered_at: null,
            entity_name: 'Ministra da Saúde',
            official_url:
              'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=Q-51',
          },
        ]);
      }
      return jsonResponse([{ last_synced_at: '2026-04-10T07:00:00Z' }]);
    };

    const res = await handleFeedRequest(
      new Request(
        'https://debaixo-dolho.vercel.app/feeds/perguntas/prazo-ultrapassado/ministra-da-saude'
      ),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(res.status).toBe(200);
    const doc = parseAtom(await res.text());
    const entries = doc.querySelectorAll('entry');
    expect(entries).toHaveLength(2);
    expect(entries[0].querySelector('summary')?.textContent).toContain(
      'com prazo prorrogado ultrapassado a 16/03/2026 e sem resposta registada'
    );
    expect(entries[1].querySelector('summary')?.textContent).toContain(
      'com prazo de 30 dias ultrapassado a 03/03/2026 e sem resposta registada'
    );

    const unknown = await handleFeedRequest(
      new Request(
        'https://debaixo-dolho.vercel.app/feeds/perguntas/prazo-ultrapassado/ministerio-inexistente'
      ),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(unknown.status).toBe(404);
    expect(unknown.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    assertNoForbiddenColumns(calls);
  });

  it('serves a deputy initiatives feed and returns 404 when deputy is not found', async () => {
    const calls: string[] = [];
    const fetchMock: FeedFetch = async (input) => {
      calls.push(input);
      const url = new URL(input);
      if (url.pathname.endsWith('/deputy_details')) {
        if (url.searchParams.get('id') === `eq.${DEPUTY_UUID}`) {
          return jsonResponse([
            {
              id: DEPUTY_UUID,
              name: 'Pessoa Exemplo Completa',
              short_name: 'Pessoa Exemplo',
              party_acronym: 'PA',
              district_name: 'Coimbra',
            },
          ]);
        }
        return jsonResponse([]);
      }
      if (url.pathname.endsWith('/initiatives')) {
        expect(url.searchParams.get('initiative_authors.deputy_id')).toBe(`eq.${DEPUTY_UUID}`);
        return jsonResponse([
          {
            external_id: '300888',
            title: 'Reforça o transporte ferroviário regional',
            number: '88/XVII',
            type: 'J',
            type_desc: 'Projeto de Lei',
            status: 'Em apreciação na comissão',
            submitted_at: '2026-04-03',
            source_url: null,
            created_at: '2026-04-03T10:00:00Z',
          },
        ]);
      }
      return jsonResponse([{ last_synced_at: '2026-04-10T07:00:00Z' }]);
    };

    const res = await handleFeedRequest(
      new Request(`https://debaixo-dolho.vercel.app/feeds/deputado/${DEPUTY_UUID}/iniciativas`),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(res.status).toBe(200);
    const doc = parseAtom(await res.text());
    expect(doc.querySelector('feed > title')?.textContent).toBe(
      "Iniciativas de Pessoa Exemplo (PA) — Debaixo d'olho"
    );
    const entry = doc.querySelector('entry');
    expect(entry?.querySelector('summary')?.textContent).toBe(
      'Iniciativa (Projeto de Lei n.º 88/XVII), assinada por Pessoa Exemplo (PA), data de entrada: 03/04/2026; última fase registada: Em apreciação na comissão (XVII Legislatura; fonte: Assembleia da República).'
    );
    expect(entry?.querySelector('link[rel="alternate"]')?.getAttribute('href')).toBe(
      'https://debaixo-dolho.vercel.app/initiatives/300888/details'
    );

    const missing = await handleFeedRequest(
      new Request(
        'https://debaixo-dolho.vercel.app/feeds/deputado/99999999-2222-4333-8444-555555555555/iniciativas'
      ),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(missing.status).toBe(404);
    expect(missing.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    assertNoForbiddenColumns(calls);
  });

  it('serves /feeds/pesquisa?q= across votes, initiatives, petitions and questions without logging', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const calls: string[] = [];
    const fetchMock: FeedFetch = async (input) => {
      calls.push(input);
      const url = new URL(input);
      if (url.pathname.endsWith('/party_votes')) {
        expect(url.searchParams.getAll('initiatives.title')).toEqual([
          'imatch.h[aáàâã]b[ií]t[aáàâã][cç][aáàâã][oóòôõ]',
          'imatch.s[oóòôõ][cç][ií][aáàâã]l',
        ]);
        return jsonResponse([
          {
            external_id: 'V-9',
            voted_at: '2026-04-09',
            result: 'approved',
            is_unanimous: false,
            parties_favor: ['PA'],
            parties_against: [],
            parties_abstain: ['PB'],
            initiatives: {
              external_id: 'I-9',
              number: '9/XVII',
              type: 'J',
              type_desc: 'Projeto de Lei',
              title: 'Apoio à habitação social',
              source_url: null,
            },
          },
        ]);
      }
      if (url.pathname.endsWith('/initiatives')) {
        expect(url.searchParams.getAll('title')).toEqual([
          'imatch.h[aáàâã]b[ií]t[aáàâã][cç][aáàâã][oóòôõ]',
          'imatch.s[oóòôõ][cç][ií][aáàâã]l',
        ]);
        return jsonResponse([
          {
            external_id: 'I-8',
            title: 'Habitação social nos municípios',
            number: '8/XVII',
            type: 'P',
            type_desc: 'Proposta de Lei',
            status: 'Admitida',
            submitted_at: '2026-04-08',
            source_url: null,
          },
        ]);
      }
      if (url.pathname.endsWith('/petitions')) {
        expect(url.searchParams.getAll('subject')).toEqual([
          'imatch.h[aáàâã]b[ií]t[aáàâã][cç][aáàâã][oóòôõ]',
          'imatch.s[oóòôõ][cç][ií][aáàâã]l',
        ]);
        return jsonResponse([
          {
            external_id: 'P-7',
            number: '7',
            session: '1',
            legislature_roman: 'XVII',
            subject: 'Mais habitação social pública',
            status: 'Em apreciação',
            entered_at: '2026-04-07',
            signatures: null,
          },
        ]);
      }
      if (url.pathname.endsWith('/government_question_list_items')) {
        return jsonResponse([
          {
            id: 'Q-6',
            external_id: 'Q-EXT-6',
            number: '6',
            legislature_roman: 'XVII',
            session: 1,
            subject: 'Concurso de habitação social',
            sent_at: '2026-04-06',
            deadline_date: '2026-05-06',
            is_extended: false,
            answered_at: null,
            entity_name: 'Ministro das Infraestruturas e Habitação',
            official_url: 'https://www.parlamento.pt/q/6',
          },
        ]);
      }
      return jsonResponse([{ last_synced_at: '2026-04-10T07:00:00Z' }]);
    };

    try {
      const res = await handleFeedRequest(
        new Request('https://debaixo-dolho.vercel.app/feeds/pesquisa?q=habitacao%20social'),
        { env: ENV, fetch: fetchMock, now: NOW }
      );

      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(CACHE_SEARCH);
      const doc = parseAtom(await res.text());
      const entries = doc.querySelectorAll('entry');
      expect(entries).toHaveLength(4);
      expect([...entries].map((e) => e.querySelector('category')?.getAttribute('term'))).toEqual([
        'votacao',
        'iniciativa',
        'peticao',
        'pergunta',
      ]);
      // Missing signatures must say "sem dados", never zero.
      expect(entries[2].querySelector('summary')?.textContent).toContain('assinaturas: sem dados');
      expect(logSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
      expect(errSpy).not.toHaveBeenCalled();
      assertNoForbiddenColumns(calls);
    } finally {
      logSpy.mockRestore();
      warnSpy.mockRestore();
      errSpy.mockRestore();
    }
  });

  it('serves /feeds/index.json with fixed feeds, themes, ministries, and templates', async () => {
    const fetchMock: FeedFetch = async (input) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/rpc/get_government_questions_summary')) {
        return jsonResponse({ byMinistry: [{ entityName: 'Ministra da Saúde' }] });
      }
      return jsonResponse([{ last_synced_at: '2026-04-10T07:00:00Z' }]);
    };

    const res = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/index.json'),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe(CACHE_FEED);
    expect(res.headers.get('etag')).toBeTruthy();
    expect(res.headers.get('last-modified')).toBe('Fri, 10 Apr 2026 07:00:00 GMT');

    const body = (await res.json()) as {
      max_entries: number;
      feeds: Array<{ id: string; url: string }>;
      themes: Array<{ id: string; url: string }>;
      ministries: Array<{ slug: string; url: string }>;
      templates: Array<{ id: string; url_template: string }>;
    };
    expect(body.max_entries).toBe(50);
    expect(body.feeds.map((f) => f.id)).toEqual(['votacoes', 'leis', 'vetos']);
    expect(body.themes.length).toBe(21);
    expect(body.ministries).toEqual([
      {
        slug: 'ministra-da-saude',
        name: 'Ministra da Saúde',
        url: 'https://debaixo-dolho.vercel.app/feeds/perguntas/prazo-ultrapassado/ministra-da-saude',
        page_url:
          'https://debaixo-dolho.vercel.app/perguntas?estado=prazo-ultrapassado&entidade=Ministra%20da%20Sa%C3%BAde',
      },
    ]);
    expect(body.templates.map((t) => t.id)).toEqual([
      'tema',
      'perguntas_prazo_ultrapassado',
      'deputado_iniciativas',
      'pesquisa',
    ]);
  });
});

describe('handleFeedRequest — HTTP semantics and error handling', () => {
  it('supports HEAD, 304 Not Modified, and 405 Method Not Allowed', async () => {
    const fetchMock: FeedFetch = async () => jsonResponse([]);

    const first = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/leis'),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    const etag = first.headers.get('etag') ?? '';
    const lastModified = first.headers.get('last-modified') ?? '';

    const notModEtag = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/leis', {
        headers: { 'If-None-Match': etag },
      }),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(notModEtag.status).toBe(304);
    expect(await notModEtag.text()).toBe('');

    const notModDate = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/leis', {
        headers: { 'If-Modified-Since': lastModified },
      }),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(notModDate.status).toBe(304);

    const head = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/leis', { method: 'HEAD' }),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(head.status).toBe(200);
    expect(head.headers.get('etag')).toBe(etag);
    expect(await head.text()).toBe('');

    const post = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/leis', { method: 'POST' }),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(post.status).toBe(405);
    expect(post.headers.get('allow')).toBe('GET, HEAD');
    expect(post.headers.get('content-type')).toBe('text/plain; charset=utf-8');
  });

  it('answers 400/404 in plain text for invalid inputs without querying the database', async () => {
    const fetchMock = vi.fn<FeedFetch>();

    const badSearch = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/pesquisa?q=ab'),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(badSearch.status).toBe(400);
    expect(badSearch.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(fetchMock).not.toHaveBeenCalled();

    const badTheme = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/temas/inexistente'),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(badTheme.status).toBe(404);
    expect(badTheme.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 503 in plain text on database errors, network failures, or missing config without leaking URLs', async () => {
    const failStatus: FeedFetch = async () => new Response('boom', { status: 500 });
    const res500 = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/pesquisa?q=termo-privado'),
      { env: ENV, fetch: failStatus, now: NOW }
    );
    expect(res500.status).toBe(503);
    expect(res500.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(res500.headers.get('retry-after')).toBe('60');
    expect(res500.headers.get('cache-control')).toBe('no-store');
    const body500 = await res500.text();
    expect(body500).not.toContain('db.example.test');
    expect(body500).not.toContain('termo-privado');

    const networkFail: FeedFetch = async () => {
      throw new Error('ECONNREFUSED https://db.example.test/?q=termo-privado');
    };
    const resNet = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/votacoes'),
      { env: ENV, fetch: networkFail, now: NOW }
    );
    expect(resNet.status).toBe(503);
    expect(await resNet.text()).not.toContain('db.example.test');

    const resUnconfigured = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/votacoes'),
      { env: {}, fetch: failStatus, now: NOW }
    );
    expect(resUnconfigured.status).toBe(503);
  });

  it('caps /feeds/pesquisa combined results across all four sources at 50 entries', async () => {
    const fetchMock: FeedFetch = async (input) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/party_votes')) {
        return jsonResponse(
          Array.from({ length: 20 }, (_, i) => ({
            external_id: `SV-${i}`,
            voted_at: '2026-04-09',
            result: 'approved',
            is_unanimous: false,
            parties_favor: ['PA'],
            parties_against: [],
            parties_abstain: [],
            initiatives: {
              external_id: `SI-${i}`,
              number: `${i}`,
              type: 'J',
              type_desc: null,
              title: `Votação energia ${i}`,
              source_url: null,
            },
          }))
        );
      }
      if (url.pathname.endsWith('/initiatives')) {
        return jsonResponse(
          Array.from({ length: 20 }, (_, i) => ({
            external_id: `SNI-${i}`,
            title: `Iniciativa energia ${i}`,
            number: `${i}`,
            type: 'R',
            type_desc: null,
            status: 'Admitida',
            submitted_at: '2026-04-08',
            source_url: null,
          }))
        );
      }
      if (url.pathname.endsWith('/petitions')) {
        return jsonResponse(
          Array.from({ length: 20 }, (_, i) => ({
            external_id: `SP-${i}`,
            number: `${i}`,
            session: '1',
            legislature_roman: 'XVII',
            subject: `Petição energia ${i}`,
            status: 'Em apreciação',
            entered_at: '2026-04-07',
            signatures: 100 + i,
          }))
        );
      }
      if (url.pathname.endsWith('/government_question_list_items')) {
        return jsonResponse(
          Array.from({ length: 20 }, (_, i) => ({
            id: `SQ-${i}`,
            external_id: `SQE-${i}`,
            number: `${i}`,
            legislature_roman: 'XVII',
            session: 1,
            subject: `Pergunta energia ${i}`,
            sent_at: '2026-04-06',
            deadline_date: '2026-05-06',
            is_extended: false,
            answered_at: null,
            entity_name: 'Ministra do Ambiente e Energia',
            official_url: `https://www.parlamento.pt/q/${i}`,
          }))
        );
      }
      return jsonResponse([{ last_synced_at: '2026-04-10T07:00:00Z' }]);
    };

    const res = await handleFeedRequest(
      new Request('https://debaixo-dolho.vercel.app/feeds/pesquisa?q=energia'),
      { env: ENV, fetch: fetchMock, now: NOW }
    );
    expect(res.status).toBe(200);
    const doc = parseAtom(await res.text());
    expect(doc.querySelectorAll('entry')).toHaveLength(MAX_ENTRIES);
  });

  it('wires api/feeds.ts default export to handleFeedRequest', async () => {
    const res = await feedsEndpoint.fetch(
      new Request('https://debaixo-dolho.vercel.app/api/feeds?path=/feeds/pesquisa&q=ab')
    );
    expect(res.status).toBe(400);
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
  });
});
