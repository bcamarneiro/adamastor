import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFrom = vi.hoisted(() => vi.fn());
const mockRpc = vi.hoisted(() => vi.fn());

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: mockFrom,
    rpc: mockRpc,
  },
}));

import { fetchDiplomaDetail, fetchDiplomasPage } from './useDiplomas';

describe('useDiplomas — query filters & error propagation', () => {
  beforeEach(() => {
    mockFrom.mockReset();
    mockRpc.mockReset();
  });

  it('excludes Deliberação when filtering unpublished diplomas (estado=por-publicar)', async () => {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    const chain = {
      select(...args: unknown[]) {
        calls.push({ method: 'select', args });
        return chain;
      },
      eq(...args: unknown[]) {
        calls.push({ method: 'eq', args });
        return chain;
      },
      neq(...args: unknown[]) {
        calls.push({ method: 'neq', args });
        return chain;
      },
      is(...args: unknown[]) {
        calls.push({ method: 'is', args });
        return chain;
      },
      order(...args: unknown[]) {
        calls.push({ method: 'order', args });
        return chain;
      },
      range(...args: unknown[]) {
        calls.push({ method: 'range', args });
        return chain;
      },
      // biome-ignore lint/suspicious/noThenProperty: PostgREST query builder is thenable
      then(resolve: (value: { data: unknown[]; error: null; count: number }) => unknown) {
        return Promise.resolve({ data: [], error: null, count: 0 }).then(resolve);
      },
    };
    mockFrom.mockReturnValue(chain);

    await fetchDiplomasPage({ status: 'unpublished' }, 0, 30);

    expect(calls).toContainEqual({ method: 'eq', args: ['is_published_dr', false] });
    expect(calls).toContainEqual({ method: 'neq', args: ['type', 'Deliberação'] });
  });

  it('throws when the initiatives query fails instead of swallowing the error', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'diplomas') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    external_id: '125303',
                    type: 'Lei',
                    type_code: 'L',
                    number: '5-A',
                    civil_year: 2026,
                    session: 1,
                    legislature: 17,
                    title: 'Lei de transparência',
                    text_url: null,
                    observations: null,
                    is_published_dr: true,
                    published_at: '2026-01-28',
                    dr_number: '19',
                    dr_type: 'DR I série',
                    dr_url: null,
                    dar_published_at: '2026-01-08',
                    dar_number: '122',
                    dar_url: null,
                    decree_external_id: null,
                    decree_number: null,
                    decree_year: null,
                    activity_date: '2026-01-28',
                    superseded_by_external_id: null,
                    publications: [],
                    diploma_initiatives: [
                      {
                        initiative_external_id: '315165',
                        initiative_number: '46',
                        initiative_type: 'J',
                        initiative_text_url: null,
                      },
                    ],
                  },
                  error: null,
                }),
            }),
          }),
        };
      }
      if (table === 'initiatives') {
        return {
          select: () => ({
            in: () => Promise.resolve({ data: null, error: new Error('initiatives timeout') }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    await expect(fetchDiplomaDetail('125303')).rejects.toThrow('initiatives timeout');
  });

  it('throws when the party_votes query fails instead of pretending there are no votes', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'diplomas') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    external_id: '125303',
                    type: 'Lei',
                    type_code: 'L',
                    number: '5-A',
                    civil_year: 2026,
                    session: 1,
                    legislature: 17,
                    title: 'Lei de transparência',
                    text_url: null,
                    observations: null,
                    is_published_dr: true,
                    published_at: '2026-01-28',
                    dr_number: '19',
                    dr_type: 'DR I série',
                    dr_url: null,
                    dar_published_at: '2026-01-08',
                    dar_number: '122',
                    dar_url: null,
                    decree_external_id: null,
                    decree_number: null,
                    decree_year: null,
                    activity_date: '2026-01-28',
                    superseded_by_external_id: null,
                    publications: [],
                    diploma_initiatives: [
                      {
                        initiative_external_id: '315165',
                        initiative_number: '46',
                        initiative_type: 'J',
                        initiative_text_url: null,
                      },
                    ],
                  },
                  error: null,
                }),
            }),
          }),
        };
      }
      if (table === 'initiatives') {
        return {
          select: () => ({
            in: () =>
              Promise.resolve({
                data: [
                  {
                    id: 'ini-uuid-1',
                    external_id: '315165',
                    title: 'Projeto 1',
                    number: '46',
                    type: 'Projeto de Lei',
                    status: 'Lei',
                    submitted_at: '2025-07-01',
                  },
                ],
                error: null,
              }),
          }),
        };
      }
      if (table === 'party_votes') {
        return {
          select: () => ({
            in: () => ({
              order: () =>
                Promise.resolve({ data: null, error: new Error('party_votes unavailable') }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    await expect(fetchDiplomaDetail('125303')).rejects.toThrow('party_votes unavailable');
  });
});
