import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFrom = vi.hoisted(() => vi.fn());

vi.mock('../../lib/supabase', () => ({ supabase: { from: mockFrom } }));

import {
  fetchPathAgenda,
  fetchPathDecrees,
  fetchPathDiplomas,
  fetchPathInitiatives,
  fetchPathPetitions,
  PATH_DIPLOMA_COLUMNS,
  useProposalPath,
} from './useProposalPath';

type Call = { table: string; method: string; args: unknown[] };
type Result = { data: unknown; error: unknown };

/** Every table answers with its own result; every call on the builder is recorded. */
function mockTables(results: Record<string, Result | Result[]>): Call[] {
  const calls: Call[] = [];
  const served: Record<string, number> = {};
  mockFrom.mockImplementation((table: string) => {
    const entry = results[table] ?? { data: [], error: null };
    const index = served[table] ?? 0;
    served[table] = index + 1;
    const result = Array.isArray(entry) ? (entry[index] ?? entry[entry.length - 1]) : entry;
    const chain: Record<string, unknown> = {};
    for (const method of ['select', 'in', 'overlaps', 'contains', 'or', 'order', 'limit']) {
      chain[method] = (...args: unknown[]) => {
        calls.push({ table, method, args });
        return chain;
      };
    }
    // biome-ignore lint/suspicious/noThenProperty: PostgREST query builder is thenable
    chain.then = (resolve: (value: Result) => unknown) => Promise.resolve(result).then(resolve);
    return chain;
  });
  return calls;
}

const find = (calls: Call[], table: string, method: string) =>
  calls.filter((call) => call.table === table && call.method === method).map((call) => call.args);

const DIPLOMA = {
  external_id: '901',
  type: 'Lei',
  number: '31',
  civil_year: 2026,
  title: 'Programa de bibliotecas escolares',
  is_published_dr: true,
  published_at: '2026-06-02',
  dr_url: null,
  dar_published_at: null,
  dar_number: null,
  dar_url: null,
  decree_external_id: null,
  decree_number: null,
  decree_year: null,
  superseded_by_external_id: null,
};

const INITIATIVE = {
  external_id: '100',
  title: 'Cria um programa de bibliotecas escolares',
  number: '10/XVII',
  type: 'Projeto de Lei',
  type_desc: null,
  status: null,
  submitted_at: '2026-01-15',
  source_url: null,
  party_votes: [
    {
      external_id: 'V-1',
      session_number: 12,
      voted_at: '2026-02-20',
      result: 'approved',
      is_unanimous: false,
      parties_favor: ['PS'],
      parties_against: null,
      parties_abstain: null,
    },
  ],
};

describe('proposal path queries', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it('asks for initiatives and their votes by external id, in one request', async () => {
    const calls = mockTables({ initiatives: { data: [INITIATIVE], error: null } });
    const rows = await fetchPathInitiatives(['100', '200']);
    expect(find(calls, 'initiatives', 'in')).toEqual([['external_id', ['100', '200']]]);
    expect(mockFrom).toHaveBeenCalledTimes(1);
    expect(rows[0]?.votes).toHaveLength(1);
    expect(rows[0]).not.toHaveProperty('party_votes');
  });

  it('asks for petitions, agenda items and decrees that name the initiatives', async () => {
    const calls = mockTables({});
    await fetchPathPetitions(['100']);
    await fetchPathAgenda(['100'], '2026-06-10');
    await fetchPathDecrees(['100'], null);

    expect(find(calls, 'petitions', 'overlaps')).toEqual([
      ['originated_initiative_external_ids', ['100']],
    ]);
    expect(find(calls, 'agenda_events', 'overlaps')).toEqual([
      ['initiative_external_ids', ['100']],
    ]);
    // Only what is scheduled from today on, or went to a plenary sitting.
    expect(find(calls, 'agenda_events', 'or')).toEqual([
      ['event_date.gte.2026-06-10,event_type.eq.plenary'],
    ]);
    expect(find(calls, 'agenda_events', 'limit')).toEqual([[50]]);
    expect(find(calls, 'decree_processes', 'overlaps')).toEqual([
      ['initiative_external_ids', ['100']],
    ]);
  });

  it('asks for the decrees of a diploma record too, on the page of that diploma', async () => {
    const calls = mockTables({});
    await fetchPathDecrees(['100', '200'], '901');
    expect(find(calls, 'decree_processes', 'or')).toEqual([
      ['initiative_external_ids.ov.{"100","200"},related_diploma_external_ids.cs.{"901"}'],
    ]);

    const alone = mockTables({});
    await fetchPathDecrees([], '901');
    expect(find(alone, 'decree_processes', 'contains')).toEqual([
      ['related_diploma_external_ids', ['901']],
    ]);
  });

  it('treats a table that does not exist yet as no record, not as a failure', async () => {
    const missing = {
      data: null,
      error: { code: 'PGRST205', message: 'Could not find the table' },
    };
    mockTables({
      petitions: missing,
      agenda_events: missing,
      decree_processes: missing,
      diplomas: missing,
    });
    await expect(fetchPathPetitions(['100'])).resolves.toEqual([]);
    await expect(fetchPathAgenda(['100'], '2026-06-10')).resolves.toEqual([]);
    await expect(fetchPathDecrees(['100'], null)).resolves.toEqual([]);
    await expect(fetchPathDiplomas(['100'])).resolves.toEqual({ diplomas: [], refs: [] });
  });

  it('groups a diploma under every initiative linked to it, asking for it once', async () => {
    const calls = mockTables({
      diplomas: {
        data: [
          {
            ...DIPLOMA,
            diploma_initiatives: [
              { initiative_external_id: '200', initiative_text_url: null },
              { initiative_external_id: '100', initiative_text_url: 'https://exemplo.pt/texto' },
            ],
          },
        ],
        error: null,
      },
    });
    const result = await fetchPathDiplomas(['100', '200']);
    expect(find(calls, 'diplomas', 'in')).toEqual([
      ['diploma_initiatives.initiative_external_id', ['100', '200']],
    ]);
    expect(String(find(calls, 'diplomas', 'select')[0]?.[0])).toContain(
      'diploma_initiatives!inner(initiative_external_id,'
    );
    expect(mockFrom).toHaveBeenCalledTimes(1);
    // In the order the page gave, whatever order the answer came in.
    expect(result.diplomas).toEqual([{ ...DIPLOMA, initiative_external_ids: ['100', '200'] }]);
    expect(result.refs.map((ref) => ref.initiative_text_url)).toEqual([
      'https://exemplo.pt/texto',
      null,
    ]);
  });

  it('shows a record that gave way to another as the one that replaced it', async () => {
    const calls = mockTables({
      diplomas: [
        {
          data: [
            {
              ...DIPLOMA,
              external_id: '900',
              superseded_by_external_id: '901',
              diploma_initiatives: [{ initiative_external_id: '100' }],
            },
          ],
          error: null,
        },
        { data: [DIPLOMA], error: null },
      ],
    });
    const result = await fetchPathDiplomas(['100']);
    expect(find(calls, 'diplomas', 'select')[1]).toEqual([PATH_DIPLOMA_COLUMNS]);
    expect(find(calls, 'diplomas', 'in')[1]).toEqual(['external_id', ['901']]);
    expect(result.diplomas).toEqual([{ ...DIPLOMA, initiative_external_ids: ['100'] }]);
  });

  it('fails when the record that replaced another cannot be read', async () => {
    mockTables({
      diplomas: [
        {
          data: [
            {
              ...DIPLOMA,
              external_id: '900',
              superseded_by_external_id: '901',
              diploma_initiatives: [{ initiative_external_id: '100' }],
            },
          ],
          error: null,
        },
        { data: null, error: new Error('diplomas unavailable') },
      ],
    });
    await expect(fetchPathDiplomas(['100'])).rejects.toThrow('diplomas unavailable');
  });
});

function wrapper({ children }: PropsWithChildren) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: 0, retryDelay: 1 } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useProposalPath', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it('leaves out the steps of a query that failed and names what could not be read', async () => {
    mockTables({
      initiatives: { data: [INITIATIVE], error: null },
      agenda_events: { data: null, error: { code: '500', message: 'boom' } },
      decree_processes: { data: null, error: { code: '500', message: 'boom' } },
      diplomas: {
        data: [{ ...DIPLOMA, diploma_initiatives: [{ initiative_external_id: '100' }] }],
        error: null,
      },
    });

    const { result } = renderHook(() => useProposalPath({ initiativeIds: ['100'] }), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await waitFor(() => expect(result.current.failed).toHaveLength(2));

    expect(result.current.failed).toEqual(['agenda', 'passos do decreto']);
    // The page still has the steps of the queries that answered.
    expect(result.current.groups[0]?.steps.map((step) => step.kind)).toEqual([
      'entry',
      'vote',
      'publication',
    ]);
  });

  it('does not ask again for the initiatives the page already has', async () => {
    mockTables({});
    const seed = [{ ...INITIATIVE, votes: INITIATIVE.party_votes }];
    const { result } = renderHook(
      () => useProposalPath({ initiativeIds: ['100'], seedInitiatives: seed as never }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const tables = mockFrom.mock.calls.map(([table]) => table).sort();
    expect(tables).toEqual(['agenda_events', 'decree_processes', 'diplomas', 'petitions']);
    expect(result.current.failed).toEqual([]);
    expect(result.current.groups[0]?.steps.map((step) => step.kind)).toEqual(['entry', 'vote']);
  });

  it('asks for nothing when the page has no initiative and no diploma', async () => {
    mockTables({});
    const { result } = renderHook(() => useProposalPath({ initiativeIds: [] }), { wrapper });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.groups).toEqual([]);
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
