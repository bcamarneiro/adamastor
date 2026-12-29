import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartyVote } from './votes';

const { maybeSingle, eq, select, from } = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  return { maybeSingle, eq, select, from };
});

vi.mock('../../lib/supabase', () => ({
  supabase: { from },
}));

import { fetchVote, useVote } from './useVote';

const sampleVote: PartyVote = {
  external_id: 'V-101',
  initiative_id: 'init-uuid-1',
  session_number: 42,
  voted_at: '2026-03-15',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['PSD', 'PS'],
  parties_against: ['CH'],
  parties_abstain: ['IL'],
  initiatives: {
    external_id: 'INI-500',
    number: '123/XVII',
    type: 'Projeto de Lei',
    title: 'Medidas de apoio à habitação jovem',
  },
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('fetchVote', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('queries party_votes by external_id and returns the vote when found', async () => {
    maybeSingle.mockResolvedValueOnce({ data: sampleVote, error: null });

    const vote = await fetchVote('V-101');

    expect(from).toHaveBeenCalledWith('party_votes');
    expect(select).toHaveBeenCalledWith(expect.stringContaining('external_id'));
    expect(eq).toHaveBeenCalledWith('external_id', 'V-101');
    expect(maybeSingle).toHaveBeenCalledTimes(1);
    expect(vote).toEqual(sampleVote);
  });

  it('returns null when no vote matches the external_id', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: null });

    const vote = await fetchVote('desconhecido');

    expect(vote).toBeNull();
  });

  it('throws when the request fails', async () => {
    const dbError = new Error('connection refused');
    maybeSingle.mockResolvedValueOnce({ data: null, error: dbError });

    await expect(fetchVote('V-101')).rejects.toThrow('connection refused');
  });
});

describe('useVote', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads the vote for a valid id', async () => {
    maybeSingle.mockResolvedValueOnce({ data: sampleVote, error: null });

    const { result } = renderHook(() => useVote('V-101'), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(sampleVote);
  });

  it('resolves to null for an unknown id', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: null });

    const { result } = renderHook(() => useVote('nao-existe'), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    expect(result.current.isError).toBe(false);
  });

  it('exposes error state when the query fails', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: new Error('network error') });

    const { result } = renderHook(() => useVote('V-101'), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
  });

  it('does not query when voteId is empty or whitespace', () => {
    const { result } = renderHook(() => useVote('   '), { wrapper: createWrapper() });

    expect(result.current.fetchStatus).toBe('idle');
    expect(from).not.toHaveBeenCalled();
  });
});
