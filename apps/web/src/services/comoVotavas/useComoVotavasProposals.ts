import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { INITIATIVE_COLUMNS, VOTE_COLUMNS } from '@/services/votes/useRecentVotes';
import type { PartyVote } from '@/services/votes/votes';
import { PROPOSAL_LIMIT, selectProposals } from './comoVotavas';

/** Fetch a small buffer so votes without a party record or title still yield up to 10 proposals. */
const FETCH_LIMIT = 40;

export function useComoVotavasProposals(limit = PROPOSAL_LIMIT) {
  return useQuery({
    queryKey: ['como-votavas-proposals', limit],
    queryFn: async (): Promise<PartyVote[]> => {
      const { data, error } = await supabase
        .from('party_votes')
        .select(`${VOTE_COLUMNS}, initiatives(${INITIATIVE_COLUMNS})`)
        .eq('is_unanimous', false)
        .order('voted_at', { ascending: false })
        .order('initiative_id', { ascending: true })
        .limit(FETCH_LIMIT);

      if (error) throw error;
      return selectProposals((data ?? []) as unknown as PartyVote[], limit);
    },
    staleTime: 1000 * 60 * 30,
  });
}
