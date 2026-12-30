/**
 * Invented rows, shaped like the columns in `supabase/migrations`, and a stand-in for the
 * REST interface that serves them. Used only by the tests of this folder.
 */

import type { Fetch } from './rest.js';

export const DEPUTY_ID = '11111111-2222-4333-8444-555555555555';
export const SYNCED_AT = '2026-12-29T06:10:00+00:00';

const initiative = {
  id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
  external_id: '900001',
  title: 'Aprova medidas de exemplo para a habitação',
  number: '12',
  type: 'J',
  type_desc: 'Projeto de Lei',
  status: 'Votação na generalidade',
  submitted_at: '2026-10-02T00:00:00+00:00',
  source_url: null,
};

const vote = {
  external_id: '700001',
  voted_at: '2026-11-20',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['AAA', 'BBB'],
  parties_against: ['CCC'],
  parties_abstain: ['DDD'],
};

/** Published with the result only: the positions are unknown, not empty. */
const voteWithoutGroups = {
  external_id: '700002',
  voted_at: '2026-11-21',
  result: 'rejected',
  is_unanimous: false,
  parties_favor: null,
  parties_against: [],
  parties_abstain: null,
};

const initiativeRef = { external_id: '900001', number: '12', type: 'J', title: initiative.title };

/** More than the tools ask for, as the view really has: none of the extras may come out. */
const deputy = {
  id: DEPUTY_ID,
  name: 'Ana Maria Exemplo',
  short_name: 'Ana Exemplo',
  party_acronym: 'AAA',
  party_name: 'Partido de Exemplo',
  district_name: 'Braga',
  is_active: true,
  mandate_start: '2026-06-03',
  mandate_end: null,
  meetings_attended: 41,
  meetings_total: 45,
  deputy_source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=90001',
  birth_date: '1970-01-01',
  work_score: 88,
  grade: 'A',
  national_rank: 3,
  district_rank: 1,
};

export const ROWS: Record<string, unknown[]> = {
  sync_state: [
    { dataset: 'agenda', last_synced_at: SYNCED_AT, last_changed_at: '2026-12-28T06:10:00+00:00' },
    { dataset: 'diplomas', last_synced_at: SYNCED_AT, last_changed_at: SYNCED_AT },
    { dataset: 'informacao_base', last_synced_at: SYNCED_AT, last_changed_at: SYNCED_AT },
    { dataset: 'iniciativas', last_synced_at: SYNCED_AT, last_changed_at: null },
    { dataset: 'peticoes', last_synced_at: SYNCED_AT, last_changed_at: SYNCED_AT },
    { dataset: 'requerimentos', last_synced_at: SYNCED_AT, last_changed_at: SYNCED_AT },
  ],
  initiatives: [
    {
      ...initiative,
      party_votes: [vote, voteWithoutGroups],
      initiative_authors: [
        {
          deputies: {
            id: DEPUTY_ID,
            name: deputy.name,
            short_name: deputy.short_name,
            parties: { acronym: 'AAA' },
          },
        },
      ],
    },
  ],
  party_votes: [
    { ...vote, initiatives: initiativeRef },
    { ...voteWithoutGroups, initiatives: initiativeRef },
  ],
  deputy_details: [deputy],
  agenda_events: [
    {
      external_id: 5001,
      event_date: '2026-12-30',
      end_date: null,
      start_time: '15:00:00',
      end_time: null,
      all_day: false,
      title: 'Reunião Plenária',
      subtitle: null,
      event_type: 'plenary',
      committee: null,
      location: 'Sala das Sessões',
      official_url: null,
      summary_excerpt: 'Debate de exemplo sobre habitação.',
    },
  ],
  diplomas: [
    {
      external_id: '300001',
      type: 'Lei',
      number: '40',
      civil_year: 2026,
      title: 'Lei de exemplo sobre habitação',
      text_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=1',
      is_published_dr: true,
      published_at: '2026-12-01',
      dr_number: '233',
      dr_url: 'https://diariodarepublica.pt/dr/detalhe/lei/40-2026-000000',
      activity_date: '2026-11-25',
    },
    {
      external_id: '300002',
      type: 'Decreto da Assembleia',
      number: '41',
      civil_year: 2026,
      title: 'Decreto de exemplo',
      text_url: null,
      is_published_dr: false,
      published_at: null,
      dr_number: null,
      dr_url: null,
      activity_date: '2026-12-10',
    },
  ],
  government_question_list_items: [
    {
      external_id: '187797',
      number: '150',
      subject: 'Tempos de espera num serviço público de exemplo',
      sent_at: '2026-11-03',
      entity_name: 'Ministério de Exemplo',
      deadline_date: '2026-12-03',
      answered_at: null,
      answer_url: null,
      first_author_name: 'Ana Exemplo',
      first_author_group: 'AAA',
      author_count: 2,
      author_groups: ['AAA'],
      official_url:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797',
    },
  ],
  petitions: [
    {
      external_id: '34220',
      number: '77',
      session: 1,
      subject: 'Pela requalificação de uma estrada de exemplo',
      status: 'Em apreciação',
      entered_at: '2026-09-15',
      signatures: null,
      author: 'Nome que nunca deve sair',
    },
  ],
  data_status_summary: [
    {
      active_deputies_total: 230,
      parties_total: 10,
      districts_total: 22,
      initiatives_total: 1500,
      party_votes_total: 0,
      plenary_meetings_total: 45,
      latest_attendance_at: '2026-12-19',
      deputies_without_attendance: 0,
      initiatives_without_votes: null,
      votes_without_party_detail: 12,
    },
  ],
};

export interface FakeRest {
  fetch: Fetch;
  /** Every request made, in order. */
  calls: { url: URL; method: string; headers: Record<string, string> }[];
  /** The request made to one table. */
  to(table: string): URL;
}

type Route = unknown[] | (() => Response);

/**
 * Serves `rows` by table name, cut to the `limit` asked. A table that is not there answers as
 * PostgREST does when it does not know it.
 */
export function fakeRest(rows: Record<string, Route> = ROWS): FakeRest {
  const calls: FakeRest['calls'] = [];
  return {
    calls,
    to(table) {
      const call = calls.find((c) => c.url.pathname.endsWith(`/${table}`));
      if (!call) throw new Error(`no request was made to ${table}`);
      return call.url;
    },
    fetch: async (input, init) => {
      const url = new URL(input);
      calls.push({
        url,
        method: init?.method ?? 'GET',
        headers: (init?.headers ?? {}) as Record<string, string>,
      });
      const table = url.pathname.split('/').pop() ?? '';
      const route = rows[table];
      if (route === undefined) {
        return new Response(JSON.stringify({ code: 'PGRST205', message: 'not in schema cache' }), {
          status: 404,
        });
      }
      if (typeof route === 'function') return route();
      const dataset = url.searchParams.get('dataset')?.replace('eq.', '');
      const matching =
        table === 'sync_state' && dataset
          ? route.filter((row) => (row as { dataset: string }).dataset === dataset)
          : route;
      const limit = Number(url.searchParams.get('limit') ?? matching.length);
      return new Response(JSON.stringify(matching.slice(0, limit)), { status: 200 });
    },
  };
}

export const TEST_ENV = {
  VITE_SUPABASE_URL: 'https://example.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'public-test-key',
};
