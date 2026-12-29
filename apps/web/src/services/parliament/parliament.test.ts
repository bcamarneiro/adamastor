import { beforeEach, describe, expect, it, vi } from 'vitest';

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: fromMock,
  },
}));

import { buildDeputySearchExpr, deputyDisplayName, latestDeputyStatus } from './parliament';
import { fetchParliamentPage, fetchParliamentSummary } from './useParliament';

function makeQueryMock(result: { data: unknown; error: unknown; count?: number | null }) {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    ilike: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    // biome-ignore lint/suspicious/noThenProperty: mimics PostgREST PromiseLike builder
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve),
  };
  return query;
}

describe('parliament helpers', () => {
  it('picks the open status entry over historical ones', () => {
    expect(
      latestDeputyStatus({
        is_active: false,
        deputy_status_history: [
          { status: 'Efetivo', start_date: '2025-06-03', end_date: '2025-10-01' },
          { status: 'Renunciou', start_date: '2025-10-02', end_date: null },
        ],
      })
    ).toBe('Renunciou');
  });

  it('falls back to Mandato cessado for inactive deputies with no status history', () => {
    expect(latestDeputyStatus({ is_active: false, deputy_status_history: [] })).toBe(
      'Mandato cessado'
    );
    expect(latestDeputyStatus({ is_active: true, deputy_status_history: [] })).toBeNull();
  });

  it('formats uppercase parliamentary names into readable case', () => {
    expect(deputyDisplayName({ short_name: 'JOÃO DA SILVA', name: 'JOÃO MANUEL DA SILVA' })).toBe(
      'João da Silva'
    );
    expect(deputyDisplayName({ short_name: null, name: 'MARIA COSTA' })).toBe('Maria Costa');
  });

  it('builds a quoted accent-insensitive PostgREST .or() search expression', () => {
    const expr = buildDeputySearchExpr('joao, silva');
    expect(expr).toContain('name.imatch."');
    expect(expr).toContain('short_name.imatch."');
    expect(expr).toContain('[aáàâã]');
    expect(expr).toContain('[oóòôõ]');
  });
});

describe('fetchParliamentPage', () => {
  beforeEach(() => {
    fromMock.mockReset();
  });

  it('filters to active deputies by default with pagination, filters, and accent-insensitive search', async () => {
    const query = makeQueryMock({
      data: [
        {
          id: 'dep-1',
          external_id: '101',
          name: 'João Silva',
          short_name: 'João Silva',
          is_active: true,
          mandate_start: '2025-06-03',
          mandate_end: null,
          legislature: 17,
          parties: { id: 'p-1', acronym: 'PS', color: '#FF66B2' },
          districts: { id: 'd-1', name: 'Lisboa' },
          deputy_status_history: [{ status: 'Efetivo', start_date: '2025-06-03', end_date: null }],
        },
      ],
      error: null,
      count: 65,
    });
    fromMock.mockReturnValueOnce(query);

    const res = await fetchParliamentPage(
      { legislature: 17, party: 'PS', district: 'Lisboa', search: 'joao' },
      1,
      50
    );

    expect(fromMock).toHaveBeenCalledWith('deputies');
    expect(query.select).toHaveBeenCalledWith(expect.stringContaining('parties!inner'), {
      count: 'exact',
    });
    expect(query.select).toHaveBeenCalledWith(expect.stringContaining('districts!inner'), {
      count: 'exact',
    });
    expect(query.select).toHaveBeenCalledWith(
      expect.not.stringContaining('seated:deputy_status_history!inner'),
      { count: 'exact' }
    );
    expect(query.eq).toHaveBeenCalledWith('legislature', 17);
    expect(query.eq).toHaveBeenCalledWith('is_active', true);
    expect(query.eq).toHaveBeenCalledWith('parties.acronym', 'PS');
    expect(query.eq).toHaveBeenCalledWith('districts.name', 'Lisboa');
    expect(query.or).toHaveBeenCalledWith(buildDeputySearchExpr('joao'));
    expect(query.range).toHaveBeenCalledWith(50, 99);
    expect(res.totalCount).toBe(65);
    expect(res.items).toHaveLength(1);
    expect(res.items[0].parties?.color).toBe('#FF66B2');
  });

  it('includes former seat-holders via seated status inner join and excludes never-seated suplentes when includeFormer is true', async () => {
    const query = makeQueryMock({
      data: [
        {
          id: 'dep-former',
          external_id: '202',
          name: 'Ana Ferreira',
          short_name: 'Ana Ferreira',
          is_active: false,
          mandate_start: '2025-06-03',
          mandate_end: '2026-01-10',
          legislature: 17,
          parties: { id: 'p-1', acronym: 'PS', color: '#FF66B2' },
          districts: { id: 'd-1', name: 'Lisboa' },
          deputy_status_history: [
            { status: 'Efetivo', start_date: '2025-06-03', end_date: '2026-01-10' },
            { status: 'Renunciou', start_date: '2026-01-11', end_date: null },
          ],
        },
      ],
      error: null,
      count: 270,
    });
    fromMock.mockReturnValueOnce(query);

    const res = await fetchParliamentPage({ legislature: 17, includeFormer: true }, 0, 50);

    expect(query.select).toHaveBeenCalledWith(
      expect.stringContaining('seated:deputy_status_history!inner(status)'),
      { count: 'exact' }
    );
    expect(query.ilike).toHaveBeenCalledWith('seated.status', '%efetivo%');
    expect(query.eq).not.toHaveBeenCalledWith('is_active', true);
    expect(res.totalCount).toBe(270);
    expect(res.items[0].deputy_status_history).toHaveLength(2);
  });

  it('throws when Supabase returns an error', async () => {
    fromMock.mockReturnValueOnce(makeQueryMock({ data: null, error: new Error('db down') }));

    await expect(fetchParliamentPage({}, 0, 50)).rejects.toThrow('db down');
  });
});

describe('fetchParliamentSummary', () => {
  beforeEach(() => {
    fromMock.mockReset();
  });

  it('counts only active deputies in office via head query alongside parties and districts', async () => {
    const countQuery = makeQueryMock({ data: null, error: null, count: 230 });
    const partiesQuery = makeQueryMock({
      data: [{ id: 'p-1', acronym: 'PS', name: 'Partido Socialista', color: '#FF66B2' }],
      error: null,
    });
    const districtsQuery = makeQueryMock({
      data: [
        { id: 'd-2', name: 'Porto', slug: 'porto' },
        { id: 'd-1', name: 'Águeda', slug: 'agueda' },
      ],
      error: null,
    });

    fromMock
      .mockReturnValueOnce(countQuery)
      .mockReturnValueOnce(partiesQuery)
      .mockReturnValueOnce(districtsQuery);

    const summary = await fetchParliamentSummary(17);

    expect(countQuery.select).toHaveBeenCalledWith('id', { count: 'exact', head: true });
    expect(countQuery.eq).toHaveBeenCalledWith('is_active', true);
    expect(countQuery.eq).toHaveBeenCalledWith('legislature', 17);
    expect(summary.totalDeputies).toBe(230);
    expect(summary.districts.map((d) => d.name)).toEqual(['Águeda', 'Porto']);
    expect(summary.parties).toHaveLength(1);
  });
});
