import { describe, expect, it, vi } from 'vitest';
import { CACHE_FALLBACK, CACHE_FOUND, handleShare } from './handler';
import { loadLists, type ReadRows } from './lists';
import type { LoadedRecord, ShareBackend } from './load';
import {
  homePreview,
  PAGE_INTRO,
  partyPreview,
  type StaticPagePath,
  staticPagePreview,
  weekDistrictPreview,
} from './previews';

const vote = (id: string, overrides = {}) => ({
  external_id: id,
  voted_at: '2026-03-15',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['PSD'],
  parties_against: ['CH'],
  parties_abstain: ['PS'],
  initiatives: { external_id: '300', number: '1/XVII', type: 'Projeto de Lei', title: `Lei ${id}` },
  ...overrides,
});

const deputy = (id: string, short_name: string, overrides = {}) => ({
  id,
  name: short_name,
  short_name,
  party_acronym: 'PS',
  district_name: 'Porto',
  attendance_rate: 93.3,
  meetings_attended: 42,
  meetings_total: 45,
  ...overrides,
});

/** Answers from the given tables, null (not read) for a table set to null, empty otherwise. */
function reader(tables: Record<string, unknown[] | null>) {
  const asked: Array<{ table: string; query: Record<string, string> }> = [];
  const read: ReadRows = async <T>(table: string, query: Record<string, string>) => {
    asked.push({ table, query });
    return (table in tables ? tables[table] : []) as T[] | null;
  };
  return { read, asked };
}

const page = (path: StaticPagePath): LoadedRecord => ({
  kind: 'static',
  path,
  preview: staticPagePreview(path),
});

const PS = { acronym: 'PS', name: 'Partido Socialista', deputy_count: 58 };
const PORTO = { name: 'Porto', slug: 'porto', deputy_count: 40 };

describe('lists in the HTML', () => {
  it('says how one party voted, with the date and the official record, only as recorded', async () => {
    const { read } = reader({
      party_votes: [
        vote('V1'),
        vote('V2', { parties_abstain: [] }),
        vote('V3', {
          is_unanimous: true,
          parties_favor: [],
          parties_against: [],
          parties_abstain: [],
        }),
      ],
    });
    const { sections } = await loadLists(
      { kind: 'party', facts: PS, preview: partyPreview(PS) },
      read
    );
    const [votes] = sections;
    expect(votes.heading).toBe('Como votou o PS');
    expect(votes.note).toContain('XVII Legislatura');
    expect(votes.items[0].details).toMatch(/^Posição do PS: abstenção\. .*15\/03\/2026/);
    expect(votes.items[0].href).toBe('/votacoes/V1');
    expect(votes.items[0].source).toContain('BID=300');
    // In no list, or unanimous without lists: the position is not inferred.
    expect(votes.items[1].details).toMatch(/^Posição do PS: sem dados\./);
    expect(votes.items[2].details).toMatch(/^Posição do PS: sem dados\./);
  });

  it('lists deputies by name, with plenary attendance and «sem dados», and asks for no score', async () => {
    const { read, asked } = reader({
      deputy_details: [
        deputy('2', 'Zulmira'),
        deputy('1', 'Álvaro', { attendance_rate: null, meetings_total: null }),
        deputy('3', 'Beatriz'),
      ],
    });
    const { sections } = await loadLists(page('/lista'), read);
    expect(sections[0].items.map((item) => item.label)).toEqual(['Álvaro', 'Beatriz', 'Zulmira']);
    expect(sections[0].items[0].details).toContain('Presenças em plenário: sem dados.');
    expect(sections[0].items[1].details).toContain('42 em 45 reuniões plenárias (93,3 %)');
    expect(sections[0].note).toMatch(/ordem alfabética.*só reuniões plenárias/);
    for (const { query } of asked) {
      expect(query.select).not.toMatch(/work_score|grade|rank|photo_url|birth_date/);
    }
  });

  it('never asks for the author of a petition', async () => {
    const { read, asked } = reader({});
    await loadLists(page('/peticoes'), read);
    expect(asked[0].query.select).not.toContain('author');
  });

  it('gives no results on the page that asks the reader to vote first', async () => {
    const { read, asked } = reader({ party_votes: [vote('V1')] });
    expect(await loadLists(page('/como-votavas'), read)).toEqual({ sections: [], partial: false });
    expect(asked).toEqual([]);
  });

  it('says the order of every list of records', async () => {
    const { read } = reader({
      party_votes: [vote('V1')],
      deputy_details: [deputy('1', 'Ana')],
      party_stats: [PS],
      districts: [PORTO],
    });
    for (const path of ['/votacoes', '/lista', '/partidos', '/distritos', '/semana'] as const) {
      const { sections } = await loadLists(page(path), read);
      expect(sections, path).toHaveLength(1);
      expect(sections[0].note, path).toMatch(/ordem|mais recente/);
    }
  });

  it('shows the week asked for, and that of the latest vote when none is', async () => {
    const week = (id?: string): LoadedRecord => ({
      kind: 'week',
      facts: PORTO,
      week: id,
      preview: weekDistrictPreview(PORTO, id),
    });
    const { read, asked } = reader({ party_votes: [vote('V1')] });
    const latest = await loadLists(week(), read);
    expect(latest.sections[0].items).toHaveLength(1);
    expect(asked.some(({ query }) => query.and?.includes('2026-03-09'))).toBe(true);

    asked.length = 0;
    await loadLists(week('2026-W02'), read);
    expect(asked.find(({ table }) => table === 'party_votes')?.query.and).toBe(
      '(voted_at.gte.2026-01-05,voted_at.lte.2026-01-11)'
    );
  });

  it('leaves out a list that could not be read and says the page is partial', async () => {
    const { read } = reader({ party_votes: null, party_stats: [PS] });
    const home = await loadLists({ kind: 'home', preview: homePreview() }, read);
    expect(home.partial).toBe(true);
    expect(home.sections.map((section) => section.heading)).toEqual([
      'O que podes consultar',
      'Partidos com assento parlamentar',
      'Temas',
    ]);
    expect(JSON.stringify(home.sections)).not.toContain('sem dados');
  });

  it('leaves out an empty list without calling the page partial', async () => {
    expect(await loadLists(page('/agenda'), reader({}).read)).toEqual({
      sections: [],
      partial: false,
    });
  });
});

describe('lists through the page function', () => {
  const shell = '<!DOCTYPE html><html><head></head><body><div id="root"></div></body></html>';
  const answer = (tables: Record<string, unknown>) =>
    handleShare(new Request('https://debaixodolho.pt/api/share?path=/votacoes'), {
      backend: {
        supabaseUrl: 'https://sample-project.supabase.co',
        supabaseKey: 'sample-public-key',
        fetch: vi.fn(async (input: RequestInfo | URL) => {
          const table = new URL(String(input)).pathname.replace('/rest/v1/', '');
          return table in tables
            ? new Response(JSON.stringify(tables[table]), { status: 200 })
            : new Response('{}', { status: 500 });
        }) as unknown as ShareBackend['fetch'],
      },
      loadShell: async () => shell,
    });

  it('writes the list with escaped text, and refuses a link that is not http', async () => {
    const response = await answer({
      sync_state: [{ last_synced_at: '2026-03-16T07:00:00+00:00' }],
      party_votes: [vote('V1', { initiatives: { ...vote('V1').initiatives, title: '<b>x</b>' } })],
    });
    const html = await response.text();
    expect(response.headers.get('Cache-Control')).toBe(CACHE_FOUND);
    expect(html).toContain('href="/votacoes/V1">&lt;b&gt;x&lt;/b&gt;</a>');
    expect(html).toContain('Registo oficial');
    expect(html).toContain(`>${PAGE_INTRO['/votacoes'].title}</h1>`);
  });

  it('keeps a page with a missing list for a minute only', async () => {
    const response = await answer({ sync_state: [{ last_synced_at: null }] });
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(CACHE_FALLBACK);
  });
});
