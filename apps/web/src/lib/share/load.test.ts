import { describe, expect, it, vi } from 'vitest';
import { backendFromEnv, loadDataDate, loadPageData, loadPreview, type ShareBackend } from './load';
import { matchShareRoute, type ShareRoute } from './routes';

const SUPABASE_URL = 'https://sample-project.supabase.co';
const SUPABASE_KEY = 'sample-public-key';
const DEPUTY_ID = '11111111-2222-4333-8444-555555555555';

/** A REST API that answers each table with the given rows, and remembers what was asked. */
function restApi(tables: Record<string, unknown>) {
  const requests: Array<{ url: URL; headers: Record<string, string> }> = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    requests.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    const table = url.pathname.replace('/rest/v1/', '');
    if (!(table in tables)) return new Response('{"message":"not found"}', { status: 404 });
    return new Response(JSON.stringify(tables[table]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  const backend: ShareBackend = {
    supabaseUrl: SUPABASE_URL,
    supabaseKey: SUPABASE_KEY,
    fetch: fetchMock as unknown as typeof fetch,
  };
  return { backend, requests, fetchMock };
}

function route(path: string): ShareRoute {
  const matched = matchShareRoute(path);
  if (!matched) throw new Error(`no route for ${path}`);
  return matched;
}

const VOTE = {
  external_id: 'V-420',
  voted_at: '2026-03-15',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['PSD', 'PS', 'IL'],
  parties_against: ['CH'],
  parties_abstain: ['L'],
  initiatives: { number: '123/XVII', type: 'Projeto de Lei', title: 'Regime de exemplo' },
};

describe('vote', () => {
  it('says the result, the date and the groups on each side, in the order of the record', async () => {
    const { backend, requests } = restApi({ party_votes: [VOTE] });

    const preview = await loadPreview(route('/votacoes/V-420'), backend);

    expect(preview?.title).toBe('Votação de 15/03/2026 — Regime de exemplo');
    expect(preview?.description).toBe(
      'Projeto de Lei 123/XVII — Aprovado a 15/03/2026. A favor: PSD, PS, IL. Contra: CH. Abstenção: L.'
    );
    expect(preview?.path).toBe('/votacoes/V-420');
    expect(preview?.image).toBe('/og/votacoes/V-420');
    expect(preview?.card.facts).toEqual([
      { label: 'Resultado', value: 'Aprovado' },
      { label: 'Data', value: '15/03/2026' },
      { label: 'A favor', value: 'PSD, PS, IL' },
      { label: 'Contra', value: 'CH' },
      { label: 'Abstenção', value: 'L' },
    ]);

    expect(requests).toHaveLength(1);
    expect(requests[0].url.pathname).toBe('/rest/v1/party_votes');
    expect(requests[0].url.searchParams.get('external_id')).toBe('eq.V-420');
    expect(requests[0].url.searchParams.get('limit')).toBe('1');
    expect(requests[0].headers.apikey).toBe(SUPABASE_KEY);
    expect(requests[0].headers.Authorization).toBe(`Bearer ${SUPABASE_KEY}`);
  });

  it('says unanimous only when the record says so', async () => {
    const unanimous = restApi({
      party_votes: [{ ...VOTE, is_unanimous: true, parties_against: [], parties_abstain: [] }],
    });
    const everyoneInFavour = restApi({
      party_votes: [{ ...VOTE, is_unanimous: false, parties_against: [], parties_abstain: [] }],
    });
    const notRecorded = restApi({
      party_votes: [{ ...VOTE, is_unanimous: null, parties_against: [], parties_abstain: [] }],
    });

    expect((await loadPreview(route('/votacoes/V-420'), unanimous.backend))?.description).toBe(
      'Projeto de Lei 123/XVII — Aprovado por unanimidade a 15/03/2026. A favor: PSD, PS, IL.'
    );
    for (const api of [everyoneInFavour, notRecorded]) {
      const preview = await loadPreview(route('/votacoes/V-420'), api.backend);
      expect(preview?.description).toBe(
        'Projeto de Lei 123/XVII — Aprovado a 15/03/2026. A favor: PSD, PS, IL.'
      );
      expect(preview?.description).not.toContain('unanimidade');
    }
  });

  it('uses the literal word for a rejected vote', async () => {
    const { backend } = restApi({ party_votes: [{ ...VOTE, result: 'rejected' }] });

    const preview = await loadPreview(route('/votacoes/V-420'), backend);

    expect(preview?.description).toBe(
      'Projeto de Lei 123/XVII — Rejeitado a 15/03/2026. A favor: PSD, PS, IL. Contra: CH. Abstenção: L.'
    );
  });

  it('never writes a count of members: the data has none', async () => {
    const { backend } = restApi({ party_votes: [VOTE] });

    const preview = await loadPreview(route('/votacoes/V-420'), backend);

    expect(`${preview?.description} ${JSON.stringify(preview?.card)}`).not.toMatch(
      /\d+\s+(a favor|contra|absten|deputad|votos)/i
    );
  });

  it('writes "sem dados" for what is missing, never a guess', async () => {
    const { backend } = restApi({
      party_votes: [
        {
          external_id: 'V-421',
          voted_at: null,
          result: null,
          is_unanimous: null,
          parties_favor: null,
          parties_against: null,
          parties_abstain: null,
          initiatives: null,
        },
      ],
    });

    const preview = await loadPreview(route('/votacoes/V-421'), backend);

    expect(preview?.title).toBe('Votação');
    expect(preview?.card.title).toBe('Sem título');
    expect(preview?.description).toBe(
      'Resultado: sem dados. Os dados do Parlamento não dizem como votou cada partido.'
    );
    expect(preview?.card.facts).toEqual([
      { label: 'Resultado', value: 'sem dados' },
      { label: 'Data', value: 'sem dados' },
      {
        label: 'Grupos parlamentares',
        value: 'Os dados do Parlamento não dizem como votou cada partido.',
      },
    ]);
  });

  it('keeps the date when only the result is missing', async () => {
    const { backend } = restApi({ party_votes: [{ ...VOTE, result: null }] });

    const preview = await loadPreview(route('/votacoes/V-420'), backend);

    expect(preview?.description).toBe(
      'Projeto de Lei 123/XVII — Votação a 15/03/2026, resultado: sem dados. A favor: PSD, PS, IL. Contra: CH. Abstenção: L.'
    );
  });
});

describe('initiative', () => {
  const INITIATIVE = {
    external_id: '300123',
    title: 'Altera o regime de exemplo',
    number: '45',
    type: 'J',
    type_desc: 'Projeto de Lei',
    status: 'Votação na generalidade',
    submitted_at: '2026-02-01T00:00:00+00:00',
  };

  it('says the type, the number and the last recorded phase', async () => {
    const { backend, requests } = restApi({ initiatives: [INITIATIVE] });

    const preview = await loadPreview(route('/initiatives/300123/details'), backend);

    expect(preview?.title).toBe('Projeto de Lei n.º 45 — Altera o regime de exemplo');
    expect(preview?.card.title).toBe('Altera o regime de exemplo');
    expect(preview?.description).toBe(
      'Projeto de Lei n.º 45. Última fase registada: Votação na generalidade.'
    );
    expect(preview?.path).toBe('/initiatives/300123/details');
    expect(preview?.card.facts).toEqual([
      { label: 'Última fase registada', value: 'Votação na generalidade' },
      { label: 'Apresentada a', value: '01/02/2026' },
    ]);
    expect(requests[0].url.searchParams.get('external_id')).toBe('eq.300123');
  });

  it('writes "sem dados" when the phase and the date are missing', async () => {
    const { backend } = restApi({
      initiatives: [
        { ...INITIATIVE, number: null, type_desc: null, status: null, submitted_at: null },
      ],
    });

    const preview = await loadPreview(route('/initiatives/300123/details'), backend);

    expect(preview?.description).toBe('J. Última fase registada: sem dados.');
    expect(preview?.card.facts[1]).toEqual({ label: 'Apresentada a', value: 'sem dados' });
  });

  it('looks a uuid up as either identifier, as the page does', async () => {
    const { backend, requests } = restApi({ initiatives: [INITIATIVE] });

    await loadPreview(route(`/initiatives/${DEPUTY_ID}/details`), backend);

    expect(requests[0].url.searchParams.get('or')).toBe(
      `(id.eq.${DEPUTY_ID},external_id.eq.${DEPUTY_ID})`
    );
  });
});

describe('deputy', () => {
  const DEPUTY = {
    id: DEPUTY_ID,
    name: 'Maria Exemplo da Silva',
    short_name: 'Maria Exemplo',
    party_acronym: 'PS',
    district_name: 'Braga',
  };

  it('says the name, the party and the electoral district', async () => {
    const { backend, requests } = restApi({ deputy_details: [DEPUTY] });

    const preview = await loadPreview(route(`/deputado/${DEPUTY_ID}`), backend);

    expect(preview?.title).toBe('Maria Exemplo da Silva');
    expect(preview?.description).toBe(
      'Maria Exemplo da Silva. Partido: PS. Círculo eleitoral: Braga. Presenças em plenário, iniciativas e votações do partido, com dados oficiais do Parlamento.'
    );
    expect(preview?.type).toBe('profile');
    expect(preview?.card.title).toBe('Maria Exemplo');
    expect(preview?.card.facts).toEqual([
      { label: 'Nome completo', value: 'Maria Exemplo da Silva' },
      { label: 'Partido', value: 'PS' },
      { label: 'Círculo eleitoral', value: 'Braga' },
    ]);
    expect(requests[0].url.searchParams.get('id')).toBe(`eq.${DEPUTY_ID}`);
  });

  it('asks for no grade, score, rank, photo or birth date', async () => {
    const { backend, requests } = restApi({ deputy_details: [DEPUTY] });

    await loadPreview(route(`/deputado/${DEPUTY_ID}`), backend);

    const select = requests[0].url.searchParams.get('select') ?? '';
    expect(select).toContain('id,name,short_name,party_acronym,district_name');
    expect(select).not.toMatch(/work_score|grade|rank|photo|birth_date/);
  });

  it('writes "sem dados" for a missing party or district', async () => {
    const { backend } = restApi({
      deputy_details: [{ ...DEPUTY, party_acronym: null, district_name: ' ' }],
    });

    const preview = await loadPreview(route(`/deputado/${DEPUTY_ID}`), backend);

    expect(preview?.description).toContain('Partido: sem dados. Círculo eleitoral: sem dados.');
  });
});

describe('party', () => {
  it('says how many members are in office', async () => {
    const { backend, requests } = restApi({
      party_stats: [{ acronym: 'PS', name: 'Partido Socialista', deputy_count: 58 }],
    });

    const preview = await loadPreview(route('/partidos/ps'), backend);

    expect(preview?.title).toBe('PS - Partido Socialista');
    expect(preview?.description).toBe(
      'PS na Assembleia da República: 58 deputados em funções. Deputados, assinaturas em iniciativas e presenças em plenário, com dados oficiais do Parlamento.'
    );
    expect(preview?.path).toBe('/partidos/ps');
    expect(preview?.card.facts).toEqual([{ label: 'Deputados em funções', value: '58' }]);
    expect(requests[0].url.searchParams.get('acronym')).toBe('ilike.ps');
    expect(requests[0].url.searchParams.get('select')).toBe('acronym,name,deputy_count');
  });

  it('uses the singular for one member and "sem dados" for an unknown count, never zero', async () => {
    const one = restApi({ party_stats: [{ acronym: 'L', name: 'LIVRE', deputy_count: 1 }] });
    const unknown = restApi({ party_stats: [{ acronym: 'L', name: null, deputy_count: null }] });

    expect((await loadPreview(route('/partidos/l'), one.backend))?.description).toContain(
      'L na Assembleia da República: 1 deputado em funções.'
    );
    const preview = await loadPreview(route('/partidos/l'), unknown.backend);
    expect(preview?.title).toBe('L');
    expect(preview?.description).toContain(
      'L na Assembleia da República: deputados em funções: sem dados.'
    );
    expect(preview?.card.facts).toEqual([{ label: 'Deputados em funções', value: 'sem dados' }]);
  });

  it('does not send a pattern wildcard to the database', async () => {
    const { backend, fetchMock } = restApi({ party_stats: [{ acronym: 'PS', name: null }] });

    expect(await loadPreview(route('/partidos/p_'), backend)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('diploma', () => {
  const DIPLOMA = {
    external_id: 'D-900',
    type: 'Lei',
    number: '12',
    civil_year: 2026,
    title: 'Aprova o regime de exemplo',
    is_published_dr: true,
    published_at: '2026-04-02',
    dr_number: '65',
    dr_type: 'DR I série',
    dar_published_at: '2026-03-20',
  };

  it('says the reference, where it was published and when', async () => {
    const { backend, requests } = restApi({ diplomas: [DIPLOMA] });

    const preview = await loadPreview(route('/diplomas/D-900'), backend);

    expect(preview?.title).toBe('Lei n.º 12/2026 — Aprova o regime de exemplo');
    expect(preview?.description).toBe(
      'Lei n.º 12/2026. Publicado em DR I série n.º 65 a 02/04/2026. Percurso oficial: iniciativas de origem, votações em plenário e publicação.'
    );
    expect(preview?.card.facts).toEqual([
      { label: 'Estado', value: 'Publicado em DR I série n.º 65 a 02/04/2026' },
      { label: 'Publicação em DAR', value: '20/03/2026' },
    ]);
    expect(requests[0].url.searchParams.get('external_id')).toBe('eq.D-900');
  });

  it('says that no publication is recorded, and "sem dados" for the date', async () => {
    const { backend } = restApi({
      diplomas: [
        {
          ...DIPLOMA,
          type: 'Decreto da Assembleia',
          number: null,
          civil_year: null,
          is_published_dr: false,
          published_at: null,
          dr_number: null,
          dr_type: null,
          dar_published_at: null,
        },
      ],
    });

    const preview = await loadPreview(route('/diplomas/D-900'), backend);

    expect(preview?.title).toBe('Decreto da Assembleia — Aprova o regime de exemplo');
    expect(preview?.description).toBe(
      'Decreto da Assembleia. Sem publicação em Diário da República registada — data: sem dados. Percurso oficial: iniciativas de origem, votações em plenário e publicação.'
    );
    expect(preview?.card.facts[1]).toEqual({ label: 'Publicação em DAR', value: 'sem dados' });
  });
});

describe('petition', () => {
  const PETITION = {
    external_id: 'P-77',
    number: '77',
    session: '1',
    legislature_roman: 'XVII',
    subject: 'Pede a revisão do regime de exemplo',
    status: 'Em apreciação',
    entered_at: '2026-01-20',
  };

  it('says the number, the subject, the state and the day it entered', async () => {
    const { backend } = restApi({ petitions: [PETITION] });

    const preview = await loadPreview(route('/peticoes/P-77'), backend);

    expect(preview?.title).toBe('Petição n.º 77/XVII/1');
    expect(preview?.description).toBe(
      'Petição n.º 77/XVII/1: Pede a revisão do regime de exemplo. Estado: Em apreciação. Entrada a 20/01/2026.'
    );
    expect(preview?.card.facts).toEqual([
      { label: 'Estado', value: 'Em apreciação' },
      { label: 'Entrada', value: '20/01/2026' },
    ]);
  });

  it('never asks for, nor writes, the name of the petitioner', async () => {
    const { backend, requests } = restApi({
      petitions: [{ ...PETITION, author: 'Pessoa de Exemplo' }],
    });

    const preview = await loadPreview(route('/peticoes/P-77'), backend);

    expect(requests[0].url.searchParams.get('select')).toBe(
      'external_id,number,session,legislature_roman,subject,status,entered_at'
    );
    expect(JSON.stringify(preview)).not.toContain('Pessoa de Exemplo');
  });

  it('writes "sem dados" for a missing state or date', async () => {
    const { backend } = restApi({
      petitions: [{ ...PETITION, session: null, status: null, entered_at: null }],
    });

    const preview = await loadPreview(route('/peticoes/P-77'), backend);

    expect(preview?.description).toBe(
      'Petição n.º 77/XVII: Pede a revisão do regime de exemplo. Estado: sem dados. Entrada a sem dados.'
    );
  });
});

describe('list pages', () => {
  it('have their fixed text without asking the database', async () => {
    const { backend, fetchMock } = restApi({});

    const preview = await loadPreview(route('/votacoes'), backend);

    expect(preview?.title).toBe('Votações');
    expect(preview?.description).toBe(
      'Como votou cada partido nas propostas do Parlamento, com ligação à fonte oficial.'
    );
    expect(preview?.image).toBe('/og/votacoes');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('when the record cannot be read', () => {
  const VOTE_ROUTE = route('/votacoes/V-420');

  it('is null for an identifier that is not in the database', async () => {
    const { backend } = restApi({ party_votes: [] });
    expect(await loadPreview(VOTE_ROUTE, backend)).toBeNull();
  });

  it('is null when the database answers with an error', async () => {
    const { backend } = restApi({});
    expect(await loadPreview(VOTE_ROUTE, backend)).toBeNull();
  });

  it('is null when the answer is not a list of rows', async () => {
    const { backend } = restApi({ party_votes: { message: 'unexpected' } });
    expect(await loadPreview(VOTE_ROUTE, backend)).toBeNull();
  });

  it('is null when the request fails or the answer is not JSON', async () => {
    const failing: ShareBackend = {
      supabaseUrl: SUPABASE_URL,
      supabaseKey: SUPABASE_KEY,
      fetch: vi.fn().mockRejectedValue(new Error('network')) as unknown as typeof fetch,
    };
    const notJson: ShareBackend = {
      ...failing,
      fetch: vi.fn(async () => new Response('<html>', { status: 200 })) as unknown as typeof fetch,
    };

    expect(await loadPreview(VOTE_ROUTE, failing)).toBeNull();
    expect(await loadPreview(VOTE_ROUTE, notJson)).toBeNull();
  });

  it('makes no request without the address or the key of the database', async () => {
    const fetchMock = vi.fn();
    const backend = backendFromEnv({}, fetchMock as unknown as typeof fetch);

    expect(await loadPreview(VOTE_ROUTE, backend)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('backendFromEnv', () => {
  it('reads the names the web app already uses', () => {
    const backend = backendFromEnv({
      VITE_SUPABASE_URL: SUPABASE_URL,
      VITE_SUPABASE_ANON_KEY: SUPABASE_KEY,
    });

    expect(backend.supabaseUrl).toBe(SUPABASE_URL);
    expect(backend.supabaseKey).toBe(SUPABASE_KEY);
  });
});

describe('loadDataDate', () => {
  it('reads the day of the dataset behind the page', async () => {
    const { backend, requests } = restApi({
      sync_state: [{ last_synced_at: '2026-12-29T06:10:00+00:00' }],
    });

    expect(await loadDataDate(route('/diplomas/D-900'), backend)).toBe('2026-12-29T06:10:00+00:00');
    expect(requests[0].url.searchParams.get('dataset')).toBe('eq.diplomas');

    await loadDataDate(route('/votacoes/V-420'), backend);
    expect(requests[1].url.searchParams.get('dataset')).toBe('eq.iniciativas');

    await loadDataDate(route(`/deputado/${DEPUTY_ID}`), backend);
    expect(requests[2].url.searchParams.get('dataset')).toBe('eq.informacao_base');

    await loadDataDate(route('/peticoes/P-77'), backend);
    expect(requests[3].url.searchParams.get('dataset')).toBe('eq.peticoes');
  });

  it('is null when the day is not known', async () => {
    const empty = restApi({ sync_state: [] });
    const never = restApi({ sync_state: [{ last_synced_at: null }] });

    expect(await loadDataDate(route('/diplomas/D-900'), empty.backend)).toBeNull();
    expect(await loadDataDate(route('/diplomas/D-900'), never.backend)).toBeNull();
  });
});

describe('district and loadPageData outcomes', () => {
  it('loads a district by slug and distinguishes missing records from database failures', async () => {
    const found = restApi({
      districts: [{ name: 'Braga', slug: 'braga', deputy_count: 19 }],
      sync_state: [{ last_synced_at: '2026-03-16T07:00:00+00:00' }],
    });
    const res = await loadPageData(route('/distrito/braga'), found.backend);
    expect(res.status).toBe('found');
    if (res.status === 'found') {
      expect(res.data.preview.title).toBe('Deputados de Braga');
      expect(res.data.dataDate).toBe('2026-03-16T07:00:00+00:00');
    }

    const missing = restApi({ districts: [], sync_state: [] });
    expect((await loadPageData(route('/distrito/nao-existe'), missing.backend)).status).toBe(
      'not_found'
    );

    const down = restApi({});
    expect((await loadPageData(route('/distrito/braga'), down.backend)).status).toBe('unavailable');
  });

  it('still returns found when sync_state fails on an existing record', async () => {
    const partial = restApi({
      districts: [{ name: 'Porto', slug: 'porto', deputy_count: 40 }],
    });
    const res = await loadPageData(route('/distrito/porto'), partial.backend);
    expect(res.status).toBe('found');
    if (res.status === 'found') {
      expect(res.data.dataDate).toBeNull();
    }
  });
});
