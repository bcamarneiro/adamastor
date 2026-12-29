import { beforeEach, describe, expect, it, vi } from 'vitest';

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: fromMock,
  },
}));

import { fetchActiveLegislature } from './useCurrentLegislature';

function makeChain(result: { data: unknown; error: unknown }) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
  return chain;
}

describe('fetchActiveLegislature', () => {
  beforeEach(() => {
    fromMock.mockReset();
  });

  it('reads the active legislature from legislature_config', async () => {
    fromMock.mockReturnValueOnce(
      makeChain({ data: { legislature_number: 18, legislature_roman: 'XVIII' }, error: null })
    );

    await expect(fetchActiveLegislature()).resolves.toEqual({ number: 18, roman: 'XVIII' });
    expect(fromMock).toHaveBeenCalledWith('legislature_config');
  });

  it('falls back to the highest legislature in deputies when legislature_config is empty', async () => {
    fromMock
      .mockReturnValueOnce(makeChain({ data: null, error: null }))
      .mockReturnValueOnce(makeChain({ data: { legislature: 17 }, error: null }));

    await expect(fetchActiveLegislature()).resolves.toEqual({ number: 17, roman: 'XVII' });
    expect(fromMock).toHaveBeenNthCalledWith(1, 'legislature_config');
    expect(fromMock).toHaveBeenNthCalledWith(2, 'deputies');
  });

  it('falls back to initiatives when deputies has no rows', async () => {
    fromMock
      .mockReturnValueOnce(makeChain({ data: null, error: { message: 'missing' } }))
      .mockReturnValueOnce(makeChain({ data: null, error: null }))
      .mockReturnValueOnce(makeChain({ data: { legislature: 17 }, error: null }));

    await expect(fetchActiveLegislature()).resolves.toEqual({ number: 17, roman: 'XVII' });
    expect(fromMock).toHaveBeenNthCalledWith(3, 'initiatives');
  });

  it('returns null when no legislature is found anywhere', async () => {
    fromMock
      .mockReturnValueOnce(makeChain({ data: null, error: null }))
      .mockReturnValueOnce(makeChain({ data: null, error: null }))
      .mockReturnValueOnce(makeChain({ data: null, error: null }));

    await expect(fetchActiveLegislature()).resolves.toBeNull();
  });
});
