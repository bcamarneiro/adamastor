import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFrom = vi.hoisted(() => vi.fn());
const mockRpc = vi.hoisted(() => vi.fn());

vi.mock('../../lib/supabase', () => ({
  supabase: { from: mockFrom, rpc: mockRpc },
}));

import {
  DECREE_COLUMNS,
  fetchDecreeSummary,
  fetchDecreesByDiploma,
  fetchDecreesByInitiative,
  fetchDecreesPage,
} from './useDecrees';

type Call = { method: string; args: unknown[] };

function chainReturning(result: { data: unknown; error: unknown; count?: number | null }) {
  const calls: Call[] = [];
  const chain: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'order', 'range', 'contains']) {
    chain[method] = (...args: unknown[]) => {
      calls.push({ method, args });
      return chain;
    };
  }
  // biome-ignore lint/suspicious/noThenProperty: PostgREST query builder is thenable
  chain.then = (resolve: (value: typeof result) => unknown) =>
    Promise.resolve(result).then(resolve);
  mockFrom.mockReturnValue(chain);
  return calls;
}

const MISSING_TABLE = {
  code: 'PGRST205',
  message: "Could not find the table 'public.decree_processes' in the schema cache",
};

describe('useDecrees queries', () => {
  beforeEach(() => {
    mockFrom.mockReset();
    mockRpc.mockReset();
  });

  it('asks only for columns the migration creates', () => {
    expect(DECREE_COLUMNS.split(', ')).toEqual([
      'decree_key',
      'decree_external_id',
      'legislature',
      'decree_number',
      'title',
      'version',
      'previous_decree_key',
      'next_decree_key',
      'law_external_id',
      'initiative_external_ids',
      'steps',
      'is_vetoed',
      'is_promulgated',
      'is_awaiting_promulgation',
      'is_confirmed_after_veto',
      'first_step_at',
      'last_step_at',
    ]);
  });

  it('pages 30 decrees of the legislature, most recent step first', async () => {
    const calls = chainReturning({ data: [], error: null, count: 0 });
    await fetchDecreesPage(null, 1, 30);

    expect(mockFrom).toHaveBeenCalledWith('decree_processes');
    expect(calls).toContainEqual({ method: 'select', args: [DECREE_COLUMNS, { count: 'exact' }] });
    expect(calls).toContainEqual({ method: 'eq', args: ['legislature', 17] });
    expect(calls).toContainEqual({ method: 'range', args: [30, 59] });
    expect(calls.filter((c) => c.method === 'order').map((c) => c.args[0])).toEqual([
      'last_step_at',
      'decree_key',
    ]);
    expect(calls.filter((c) => c.method === 'eq')).toHaveLength(1);
  });

  it.each([
    ['vetoed', 'is_vetoed'],
    ['awaiting', 'is_awaiting_promulgation'],
    ['confirmed', 'is_confirmed_after_veto'],
  ] as const)('filters «%s» in the database, not in the browser', async (filter, column) => {
    const calls = chainReturning({ data: [], error: null, count: 0 });
    await fetchDecreesPage(filter, 0, 30);
    expect(calls).toContainEqual({ method: 'eq', args: [column, true] });
  });

  it('reports a missing table as unavailable instead of failing', async () => {
    chainReturning({ data: null, error: MISSING_TABLE });
    await expect(fetchDecreesPage(null, 0, 30)).resolves.toEqual({
      items: [],
      totalCount: null,
      unavailable: true,
    });
    await expect(fetchDecreesByDiploma('900017')).resolves.toEqual([]);
    await expect(fetchDecreesByInitiative('315160')).resolves.toEqual([]);
  });

  it('propagates any other error', async () => {
    chainReturning({ data: null, error: { code: '500', message: 'boom' } });
    await expect(fetchDecreesPage(null, 0, 30)).rejects.toMatchObject({ message: 'boom' });
    await expect(fetchDecreesByDiploma('900017')).rejects.toMatchObject({ message: 'boom' });
  });

  it('finds the decrees of a diploma record and of an initiative by array containment', async () => {
    let calls = chainReturning({ data: [{ decree_key: '900017', steps: null }], error: null });
    const rows = await fetchDecreesByDiploma('900050');
    expect(calls).toContainEqual({
      method: 'contains',
      args: ['related_diploma_external_ids', ['900050']],
    });
    // A row with no steps array still renders.
    expect(rows[0]).toMatchObject({ steps: [], initiative_external_ids: [] });

    calls = chainReturning({ data: [], error: null });
    await fetchDecreesByInitiative('315160');
    expect(calls).toContainEqual({
      method: 'contains',
      args: ['initiative_external_ids', ['315160']],
    });
  });

  it('reads the aggregated counts from the summary function', async () => {
    mockRpc.mockResolvedValue({ data: { total_decrees: 126, vetoed_count: 5 }, error: null });
    await expect(fetchDecreeSummary()).resolves.toMatchObject({ total_decrees: 126 });
    expect(mockRpc).toHaveBeenCalledWith('get_decree_processes_summary', { p_legislature: 17 });
  });

  it('returns no summary when the function is missing', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { code: 'PGRST202', message: 'Could not find the function' },
    });
    await expect(fetchDecreeSummary()).resolves.toBeNull();
    mockRpc.mockResolvedValue({ data: null, error: { code: '500', message: 'boom' } });
    await expect(fetchDecreeSummary()).rejects.toMatchObject({ message: 'boom' });
  });
});
