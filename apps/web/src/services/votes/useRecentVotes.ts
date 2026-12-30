import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { accentInsensitivePattern } from '../../lib/text';
import { type PartyVote, partyFilterExpr, type VoteResult } from './votes';

export const VOTES_PAGE_SIZE = 30;

export interface VoteFilters {
  party?: string | null;
  result?: VoteResult | null;
  search?: string;
  /** Only the votes that reached the site after this moment, whenever they were held. */
  since?: string | null;
}

export const VOTE_COLUMNS =
  'external_id, initiative_id, session_number, voted_at, result, is_unanimous, parties_favor, parties_against, parties_abstain';
export const INITIATIVE_COLUMNS = 'external_id, number, type, title';

async function fetchVotesPage(
  filters: VoteFilters,
  page: number,
  pageSize: number
): Promise<PartyVote[]> {
  const search = filters.search?.trim();
  const join = search ? 'initiatives!inner' : 'initiatives';
  let q = supabase
    .from('party_votes')
    .select(`${VOTE_COLUMNS}, ${join}(${INITIATIVE_COLUMNS})`)
    .order('voted_at', { ascending: false })
    .order('initiative_id', { ascending: true })
    .range(page * pageSize, page * pageSize + pageSize - 1);

  if (filters.party) q = q.or(partyFilterExpr(filters.party));
  if (filters.result) q = q.eq('result', filters.result);
  if (filters.since) q = q.gt('created_at', filters.since);
  if (search) q = q.filter('initiatives.title', 'imatch', accentInsensitivePattern(search));

  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as PartyVote[];
}

export function useRecentVotes(filters: VoteFilters, pageSize = VOTES_PAGE_SIZE) {
  return useInfiniteQuery({
    queryKey: [
      'party-votes',
      filters.party ?? null,
      filters.result ?? null,
      filters.search ?? '',
      filters.since ?? null,
      pageSize,
    ],
    queryFn: ({ pageParam }) => fetchVotesPage(filters, pageParam, pageSize),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length === pageSize ? all.length : undefined),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 30,
  });
}

/**
 * Everything that reached the site after `since`, most recent vote first, and how many
 * there are. Past a thousand the database stops sending rows, but still counts them.
 */
export function useNewVotes(since: string | null) {
  return useQuery({
    queryKey: ['new-votes', since],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from('party_votes')
        .select(`${VOTE_COLUMNS}, initiatives(${INITIATIVE_COLUMNS})`, { count: 'exact' })
        .gt('created_at', since ?? '')
        .order('voted_at', { ascending: false })
        .order('initiative_id', { ascending: true })
        .limit(1000);
      if (error) throw error;
      const votes = (data ?? []) as unknown as PartyVote[];
      return { votes, count: count ?? votes.length };
    },
    enabled: since !== null,
    staleTime: 1000 * 60 * 30,
  });
}

/** Last N votes where a party appears (for embedding in party/deputy pages). */
export function usePartyRecentVotes(party: string | null | undefined, limit = 5) {
  return useQuery({
    queryKey: ['party-votes-party', party, limit],
    queryFn: () => fetchVotesPage({ party }, 0, limit),
    enabled: !!party,
    staleTime: 1000 * 60 * 30,
  });
}

export function useVoteParties(enabled = true) {
  return useQuery({
    queryKey: ['vote-parties'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from('parties').select('acronym').order('acronym');
      if (error) throw error;
      return (data ?? []).map((p) => p.acronym as string);
    },
    staleTime: 1000 * 60 * 60,
  });
}

/**
 * The votes held from `fromDay` on (a day, `YYYY-MM-DD`), most recent first, and how many
 * there are in all. Only `limit` rows travel: the database does the counting.
 */
export function useVotesHeldSince(fromDay: string, limit = 5) {
  return useQuery({
    queryKey: ['votes-held-since', fromDay, limit],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from('party_votes')
        .select(`${VOTE_COLUMNS}, initiatives(${INITIATIVE_COLUMNS})`, { count: 'exact' })
        .gte('voted_at', fromDay)
        .order('voted_at', { ascending: false })
        .order('initiative_id', { ascending: true })
        .limit(limit);
      if (error) throw error;
      const votes = (data ?? []) as unknown as PartyVote[];
      return { votes, count: count ?? null };
    },
    staleTime: 1000 * 60 * 30,
  });
}
