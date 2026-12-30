import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchDeputyInterests, fetchHasPublishedProfiles } from './useDeputyInterests';

interface MockResponse {
  data?: unknown;
  count?: number | null;
  error: { code?: string; message: string } | null;
}

const tableResponses = new Map<string, MockResponse>();
let headResponse: MockResponse = { count: 0, error: null };
const recordedQueries: Array<{
  table: string;
  select?: string;
  selectOptions?: unknown;
  filters: Array<[string, unknown]>;
}> = [];

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from(table: string) {
      const record: {
        table: string;
        select?: string;
        selectOptions?: unknown;
        filters: Array<[string, unknown]>;
      } = {
        table,
        filters: [],
      };
      recordedQueries.push(record);

      const response = () => {
        if (
          record.selectOptions &&
          typeof record.selectOptions === 'object' &&
          'head' in record.selectOptions &&
          (record.selectOptions as { head?: boolean }).head
        ) {
          return headResponse;
        }
        return tableResponses.get(table) ?? { data: null, error: null };
      };

      const builder = {
        select(cols: string, options?: unknown) {
          record.select = cols;
          record.selectOptions = options;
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

describe('fetchHasPublishedProfiles', () => {
  beforeEach(() => {
    tableResponses.clear();
    recordedQueries.length = 0;
    headResponse = { count: 0, error: null };
  });

  it('uses a head/count query for the legislature and distinguishes populated, empty, unmigrated, and error states', async () => {
    headResponse = { count: 340, error: null };
    expect(await fetchHasPublishedProfiles()).toEqual({
      hasAny: true,
      missingTable: false,
      error: false,
    });
    expect(recordedQueries[0]?.selectOptions).toEqual({ count: 'exact', head: true });
    expect(recordedQueries[0]?.filters).toContainEqual(['legislature', 17]);

    headResponse = { count: 0, error: null };
    expect(await fetchHasPublishedProfiles()).toEqual({
      hasAny: false,
      missingTable: false,
      error: false,
    });

    headResponse = { count: null, error: { code: 'PGRST205', message: 'table missing' } };
    expect(await fetchHasPublishedProfiles()).toEqual({
      hasAny: false,
      missingTable: true,
      error: false,
    });

    headResponse = { count: null, error: { code: '500', message: 'db down' } };
    expect(await fetchHasPublishedProfiles()).toEqual({
      hasAny: false,
      missingTable: false,
      error: true,
    });
  });
});

describe('fetchDeputyInterests', () => {
  beforeEach(() => {
    tableResponses.clear();
    recordedQueries.length = 0;
    headResponse = { count: 0, error: null };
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
    expect(result.hasAnyProfiles).toBe(true);
    expect(result.profileError).toBe(false);
    expect(result.positionsError).toBe(false);
    expect(result.organsError).toBe(false);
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

  it('returns empty state (hasAnyProfiles: false) when all three new tables are missing (unmigrated schema)', async () => {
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
      hasAnyProfiles: false,
      profileSyncedAt: null,
      fileSyncedAt: null,
    });
  });

  it('returns hasAnyProfiles: false when tables exist but have no rows for the deputy and no override', async () => {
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
      hasAnyProfiles: false,
      profileSyncedAt: null,
      fileSyncedAt: '2026-12-29T07:00:00Z',
    });
  });
});
