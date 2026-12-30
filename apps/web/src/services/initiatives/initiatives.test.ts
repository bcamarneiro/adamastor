import { beforeEach, describe, expect, it, vi } from 'vitest';

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: fromMock,
  },
}));

import {
  buildTypeFilterExpr,
  initiativeOfficialUrl,
  initiativeTypeLabel,
  isUuid,
  sortVotesNewestFirst,
} from './initiatives';
import { fetchInitiativeById, fetchInitiativesPage } from './useInitiatives';

function makeQueryMock(result: { data: unknown; error: unknown; count?: number | null }) {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    filter: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
    // biome-ignore lint/suspicious/noThenProperty: mimics PostgREST PromiseLike builder
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve),
  };
  return query;
}

describe('initiatives helpers', () => {
  it('prefers type_desc when present and falls back to type or Iniciativa', () => {
    expect(initiativeTypeLabel({ type: 'PL', type_desc: 'Projeto de Lei' })).toBe('Projeto de Lei');
    expect(initiativeTypeLabel({ type: 'Proposta de Lei', type_desc: null })).toBe(
      'Proposta de Lei'
    );
    expect(initiativeTypeLabel({ type: null, type_desc: null })).toBe('Iniciativa');
  });

  it('uses source_url when stored and falls back to official parlamento.pt URL', () => {
    expect(
      initiativeOfficialUrl({
        external_id: '314500',
        source_url: 'https://www.parlamento.pt/custom',
      })
    ).toBe('https://www.parlamento.pt/custom');
    expect(initiativeOfficialUrl({ external_id: '314500', source_url: null })).toBe(
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=314500'
    );
  });

  it('detects UUIDs accurately', () => {
    expect(isUuid('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
    expect(isUuid('314500')).toBe(false);
  });

  it('builds an accent-insensitive type filter across type and type_desc', () => {
    const expr = buildTypeFilterExpr('Projeto de Resolução');
    expect(expr).toContain('type.imatch."^');
    expect(expr).toContain('type_desc.imatch."^');
    expect(expr).toContain('[cç]');
  });

  it('sorts votes newest first', () => {
    const sorted = sortVotesNewestFirst([
      {
        id: '1',
        session_number: 10,
        voted_at: '2026-01-10',
        result: 'approved',
        is_unanimous: false,
        parties_favor: ['PS'],
        parties_against: [],
        parties_abstain: [],
      },
      {
        id: '2',
        session_number: 20,
        voted_at: '2026-03-01',
        result: 'rejected',
        is_unanimous: false,
        parties_favor: [],
        parties_against: ['PS'],
        parties_abstain: [],
      },
    ]);
    expect(sorted.map((v) => v.id)).toEqual(['2', '1']);
  });
});

describe('fetchInitiativesPage', () => {
  beforeEach(() => {
    fromMock.mockReset();
  });

  it('applies pagination, accent-insensitive search, type, status, and withVotes join', async () => {
    const query = makeQueryMock({
      data: [
        {
          id: 'ini-1',
          external_id: '314500',
          title: 'Habitação acessível',
          number: '12',
          type: 'Projeto de Lei',
          type_desc: null,
          status: 'Votação na generalidade',
          submitted_at: '2026-02-01',
          legislature: 17,
          source_url: null,
          party_votes: [],
        },
      ],
      error: null,
      count: 95,
    });
    fromMock.mockReturnValueOnce(query);

    const res = await fetchInitiativesPage(
      {
        legislature: 17,
        search: 'habitacao',
        type: 'Projeto de Lei',
        status: 'Votação',
        withVotes: true,
      },
      2,
      30
    );

    expect(fromMock).toHaveBeenCalledWith('initiatives');
    expect(query.select).toHaveBeenCalledWith(expect.stringContaining('party_votes!inner('), {
      count: 'exact',
    });
    expect(query.eq).toHaveBeenCalledWith('legislature', 17);
    expect(query.or).toHaveBeenCalledWith(buildTypeFilterExpr('Projeto de Lei'));
    expect(query.filter).toHaveBeenCalledWith('title', 'imatch', expect.stringContaining('[cç]'));
    expect(query.filter).toHaveBeenCalledWith('status', 'imatch', expect.stringContaining('[cç]'));
    expect(query.range).toHaveBeenCalledWith(60, 89);
    expect(res.totalCount).toBe(95);
    expect(res.items).toHaveLength(1);
  });

  it('throws on database error', async () => {
    fromMock.mockReturnValueOnce(makeQueryMock({ data: null, error: new Error('timeout') }));

    await expect(fetchInitiativesPage({}, 0, 30)).rejects.toThrow('timeout');
  });
});

describe('fetchInitiativeById', () => {
  beforeEach(() => {
    fromMock.mockReset();
  });

  it('looks up non-UUID identifiers by external_id and returns null when missing', async () => {
    const query = makeQueryMock({ data: null, error: null });
    fromMock.mockReturnValueOnce(query);

    await expect(fetchInitiativeById('old-xvi-999')).resolves.toBeNull();
    expect(query.eq).toHaveBeenCalledWith('external_id', 'old-xvi-999');
  });

  it('looks up UUID identifiers across id and external_id and normalizes authors', async () => {
    const uuid = '123e4567-e89b-12d3-a456-426614174000';
    const query = makeQueryMock({
      data: {
        id: uuid,
        external_id: '314500',
        title: 'Lei de teste',
        number: '10',
        type: 'Projeto de Lei',
        type_desc: null,
        status: 'Anúncio',
        submitted_at: '2026-01-10',
        legislature: 17,
        source_url: null,
        party_votes: [],
        initiative_authors: [
          {
            deputies: {
              id: 'dep-2',
              name: 'Zélia Lima',
              short_name: 'Zélia Lima',
              parties: { acronym: 'PS', color: '#FF66B2' },
            },
          },
          {
            deputies: {
              id: 'dep-1',
              name: 'Ana Silva',
              short_name: 'Ana Silva',
              parties: { acronym: 'PSD', color: '#FF6600' },
            },
          },
        ],
      },
      error: null,
    });
    fromMock.mockReturnValueOnce(query);

    const record = await fetchInitiativeById(uuid);
    expect(query.or).toHaveBeenCalledWith(`id.eq.${uuid},external_id.eq.${uuid}`);
    expect(record?.authors?.map((a) => a.short_name)).toEqual(['Ana Silva', 'Zélia Lima']);
  });
});
