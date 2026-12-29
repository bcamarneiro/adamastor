import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchDeputyInterests } from './useDeputyInterests';

interface MockResponse {
  data: unknown;
  error: { code?: string; message: string } | null;
}

const tableResponses = new Map<string, MockResponse>();
const recordedQueries: Array<{
  table: string;
  select?: string;
  filters: Array<[string, unknown]>;
}> = [];

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from(table: string) {
      const record: { table: string; select?: string; filters: Array<[string, unknown]> } = {
        table,
        filters: [],
      };
      recordedQueries.push(record);

      const response = () => tableResponses.get(table) ?? { data: null, error: null };

      const builder = {
        select(cols: string) {
          record.select = cols;
          return builder;
        },
        eq(col: string, val: unknown) {
          record.filters.push([col, val]);
          return builder;
        },
        order() {
          return builder;
        },
        maybeSingle() {
          return Promise.resolve(response());
        },
        // biome-ignore lint/suspicious/noThenProperty: mimics PostgREST PromiseLike builder
        then(onFulfilled: (value: MockResponse) => unknown) {
          return Promise.resolve(response()).then(onFulfilled);
        },
      };

      return builder;
    },
  },
}));

describe('fetchDeputyInterests', () => {
  beforeEach(() => {
    tableResponses.clear();
    recordedQueries.length = 0;
  });

  it('uses profile.synced_at (not sync_state) for profileSyncedAt and records fileSyncedAt separately', async () => {
    tableResponses.set('deputy_declared_profiles', {
      data: {
        id: 'p1',
        deputy_id: 'dep-1',
        cadastro_id: 90001,
        legislature: 17,
        profession: 'Economista',
        source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=90001',
        synced_at: '2026-12-20T07:00:00Z',
      },
      error: null,
    });
    tableResponses.set('deputy_declared_positions', {
      data: [
        {
          id: 'pos-1',
          deputy_id: 'dep-1',
          legislature: 17,
          external_id: 101,
          description: 'Membro da Assembleia Municipal',
          is_former: false,
          sort_order: 1,
          synced_at: '2026-12-25T07:00:00Z',
        },
      ],
      error: null,
    });
    tableResponses.set('deputy_parliamentary_organs', {
      data: [
        {
          id: 'org-1',
          deputy_id: 'dep-1',
          legislature: 17,
          organ_type: 'commission',
          organ_external_id: 8101,
          organ_acronym: 'CEC',
          organ_name: 'Comissão de Educação e Ciência',
          membership_type: 'Efetivo',
          roles: ['Vice-Presidente'],
          synced_at: '2026-12-25T07:00:00Z',
        },
      ],
      error: null,
    });
    tableResponses.set('sync_state', {
      data: { last_synced_at: '2026-12-29T07:00:00Z' },
      error: null,
    });

    const result = await fetchDeputyInterests('dep-1');

    expect(result.profile?.profession).toBe('Economista');
    expect(result.positions).toHaveLength(1);
    expect(result.organs).toHaveLength(1);
    expect(result.profileError).toBe(false);
    expect(result.positionsError).toBe(false);
    expect(result.organsError).toBe(false);
    // Date for a present deputy must come strictly from profile.synced_at, NOT sync_state
    expect(result.profileSyncedAt).toBe('2026-12-20T07:00:00Z');
    expect(result.fileSyncedAt).toBe('2026-12-29T07:00:00Z');

    const syncQuery = recordedQueries.find((q) => q.table === 'sync_state');
    expect(syncQuery?.filters).toContainEqual(['dataset', 'registo_biografico']);
  });

  it('preserves per-query error flags when one group query fails so it is never silently dropped', async () => {
    tableResponses.set('deputy_declared_profiles', {
      data: {
        id: 'p1',
        deputy_id: 'dep-1',
        cadastro_id: 90001,
        legislature: 17,
        profession: 'Economista',
        source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=90001',
        synced_at: '2026-12-28T07:00:00Z',
      },
      error: null,
    });
    tableResponses.set('deputy_declared_positions', {
      data: null,
      error: { code: '500', message: 'internal server error' },
    });
    tableResponses.set('deputy_parliamentary_organs', {
      data: [],
      error: null,
    });
    tableResponses.set('sync_state', { data: null, error: null });

    const result = await fetchDeputyInterests('dep-1');

    expect(result.profile).not.toBeNull();
    expect(result.profileError).toBe(false);
    expect(result.positionsError).toBe(true);
    expect(result.organsError).toBe(false);
  });

  it('returns absent state cleanly when all three new tables are missing (unmigrated schema)', async () => {
    const missingErr = { code: 'PGRST205', message: 'Could not find table in schema cache' };
    tableResponses.set('deputy_declared_profiles', { data: null, error: missingErr });
    tableResponses.set('deputy_declared_positions', { data: null, error: missingErr });
    tableResponses.set('deputy_parliamentary_organs', { data: null, error: missingErr });
    tableResponses.set('sync_state', { data: null, error: null });

    const result = await fetchDeputyInterests('dep-1');

    expect(result).toEqual({
      profile: null,
      positions: [],
      organs: [],
      profileError: false,
      positionsError: false,
      organsError: false,
      profileSyncedAt: null,
      fileSyncedAt: null,
    });
  });

  it('returns absent state when tables exist but have no rows for the deputy', async () => {
    tableResponses.set('deputy_declared_profiles', { data: null, error: null });
    tableResponses.set('deputy_declared_positions', { data: [], error: null });
    tableResponses.set('deputy_parliamentary_organs', { data: [], error: null });
    tableResponses.set('sync_state', {
      data: { last_synced_at: '2026-12-29T07:00:00Z' },
      error: null,
    });

    const result = await fetchDeputyInterests('dep-absent');

    expect(result).toEqual({
      profile: null,
      positions: [],
      organs: [],
      profileError: false,
      positionsError: false,
      organsError: false,
      profileSyncedAt: null,
      fileSyncedAt: '2026-12-29T07:00:00Z',
    });
  });
});
