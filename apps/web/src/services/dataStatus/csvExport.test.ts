import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockDownload = vi.hoisted(() => vi.fn());
const mockFrom = vi.hoisted(() => vi.fn());

vi.mock('@/lib/csv', async () => {
  const actual = await vi.importActual<typeof import('@/lib/csv')>('@/lib/csv');
  return {
    ...actual,
    triggerCsvDownload: (...args: unknown[]) => mockDownload(...args),
  };
});

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

import { exportFilteredVotesCsv, exportPublicTableCsv, PUBLIC_DOWNLOAD_TABLES } from './csvExport';

type OrderSpec = { column: string; ascending: boolean };

function createDatasetQueryMock<T extends Record<string, unknown>>(dataset: T[]) {
  const orderCalls: OrderSpec[] = [];

  mockFrom.mockImplementation(() => {
    const currentOrders: OrderSpec[] = [];
    let sliceRange: [number, number] = [0, dataset.length - 1];
    const builder = {
      select: vi.fn(() => builder),
      order: vi.fn((column: string, opts?: { ascending?: boolean }) => {
        const spec = { column, ascending: opts?.ascending ?? true };
        currentOrders.push(spec);
        orderCalls.push(spec);
        return builder;
      }),
      or: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      gt: vi.fn(() => builder),
      filter: vi.fn(() => builder),
      abortSignal: vi.fn(() => builder),
      range: vi.fn((from: number, to: number) => {
        sliceRange = [from, to];
        return builder;
      }),
      // biome-ignore lint/suspicious/noThenProperty: PostgREST query builders are PromiseLike thenables
      then: (
        resolve: (value: { data: T[]; error: null }) => unknown,
        reject?: (reason: unknown) => unknown
      ) => {
        const [from, to] = sliceRange;
        const sorted = [...dataset].sort((a, b) => {
          for (const { column, ascending } of currentOrders) {
            const av = String(a[column] ?? '');
            const bv = String(b[column] ?? '');
            if (av !== bv) return ascending ? av.localeCompare(bv) : bv.localeCompare(av);
          }
          return 0;
        });
        return Promise.resolve({ data: sorted.slice(from, to + 1), error: null }).then(
          resolve,
          reject
        );
      },
    };
    return builder;
  });

  return { orderCalls };
}

describe('csvExport tiebreaker ordering and safety cap', () => {
  beforeEach(() => {
    mockDownload.mockReset();
    mockFrom.mockReset();
  });

  it('appends a unique tiebreaker key so two-page reads with tied sort keys neither skip nor duplicate rows', async () => {
    const tiedRows = [
      {
        id: '003',
        deputy_id: 'd3',
        role_name: 'Secretário',
        role_id: 3,
        start_date: '2025-06-03',
        end_date: null,
      },
      {
        id: '001',
        deputy_id: 'd1',
        role_name: 'Presidente',
        role_id: 1,
        start_date: '2025-06-03',
        end_date: null,
      },
      {
        id: '004',
        deputy_id: 'd4',
        role_name: 'Vogal',
        role_id: 4,
        start_date: '2025-06-03',
        end_date: null,
      },
      {
        id: '002',
        deputy_id: 'd2',
        role_name: 'Vice',
        role_id: 2,
        start_date: '2025-06-03',
        end_date: null,
      },
    ];
    const { orderCalls } = createDatasetQueryMock(tiedRows);
    const rolesConfig = PUBLIC_DOWNLOAD_TABLES.find((t) => t.id === 'deputy_roles');
    if (!rolesConfig) throw new Error('missing deputy_roles config');

    const result = await exportPublicTableCsv(rolesConfig, {
      signal: new AbortController().signal,
      pageSize: 2,
    });

    expect(result).toEqual({ count: 4, truncated: false });
    // Each page query orders by start_date DESC then unique key id ASC
    expect(orderCalls.slice(0, 2)).toEqual([
      { column: 'start_date', ascending: false },
      { column: 'id', ascending: true },
    ]);

    const csv = String(mockDownload.mock.calls[0]?.[1] ?? '');
    const exportedIds = csv
      .slice(1)
      .split('\r\n')
      .slice(1)
      .map((line) => line.split(';')[0]);
    expect(exportedIds).toEqual(['001', '002', '003', '004']);
  });

  it('orders filtered votes with unique external_id tiebreaker across two pages with tied dates', async () => {
    const tiedVotes = [
      {
        external_id: 'V-3',
        initiative_id: 'init-1',
        session_number: 10,
        voted_at: '2026-03-20',
        result: 'approved',
        is_unanimous: false,
        parties_favor: ['PS'],
        parties_against: ['CH'],
        parties_abstain: [],
        initiatives: { external_id: 'I-1', number: '1/XVII', type: 'PL', title: 'Proposta A' },
      },
      {
        external_id: 'V-1',
        initiative_id: 'init-1',
        session_number: 10,
        voted_at: '2026-03-20',
        result: 'approved',
        is_unanimous: false,
        parties_favor: ['PSD'],
        parties_against: ['BE'],
        parties_abstain: [],
        initiatives: { external_id: 'I-1', number: '1/XVII', type: 'PL', title: 'Proposta A' },
      },
      {
        external_id: 'V-2',
        initiative_id: 'init-1',
        session_number: 10,
        voted_at: '2026-03-20',
        result: 'rejected',
        is_unanimous: false,
        parties_favor: ['BE'],
        parties_against: ['PS'],
        parties_abstain: [],
        initiatives: { external_id: 'I-1', number: '1/XVII', type: 'PL', title: 'Proposta A' },
      },
    ];
    const { orderCalls } = createDatasetQueryMock(tiedVotes);

    const result = await exportFilteredVotesCsv(
      {},
      { signal: new AbortController().signal, pageSize: 2 }
    );

    expect(result).toEqual({ count: 3, truncated: false });
    expect(orderCalls.slice(0, 3)).toEqual([
      { column: 'voted_at', ascending: false },
      { column: 'initiative_id', ascending: true },
      { column: 'external_id', ascending: true },
    ]);

    const csv = String(mockDownload.mock.calls[0]?.[1] ?? '');
    const exportedVoteIds = csv
      .slice(1)
      .split('\r\n')
      .slice(1)
      .map((line) => line.split(';')[1]);
    expect(exportedVoteIds).toEqual(['V-1', 'V-2', 'V-3']);
  });

  it('stops at maxRows and reports truncated: true', async () => {
    const rows = Array.from({ length: 5 }, (_, idx) => ({
      id: `p-${idx}`,
      external_id: String(idx),
      acronym: `P${idx}`,
      name: `Partido ${idx}`,
      color: '#000000',
    }));
    createDatasetQueryMock(rows);
    const partiesConfig = PUBLIC_DOWNLOAD_TABLES.find((t) => t.id === 'parties');
    if (!partiesConfig) throw new Error('missing parties config');

    const result = await exportPublicTableCsv(partiesConfig, {
      signal: new AbortController().signal,
      pageSize: 2,
      maxRows: 3,
    });

    expect(result).toEqual({ count: 3, truncated: true });
  });
});
