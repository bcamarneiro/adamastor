import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { INITIATIVE_COLUMNS, VOTE_COLUMNS } from './useRecentVotes';
import type { PartyVote } from './votes';

/**
 * Fetches a single vote by `party_votes.external_id` (Parliament's `Votacao.id`).
 *
 * `external_id` is unique per vote (`TEXT UNIQUE NOT NULL`) and is the upsert
 * conflict key used by the watcher (`onConflict: 'external_id'`), so it remains
 * stable across syncs and database re-imports — unlike `party_votes.id` (generated
 * UUID) or `initiative_id` (non-unique when an initiative has several votes).
 *
 * Returns `null` when no vote matches; throws on transport or database errors so
 * the caller can distinguish not-found from a failed request.
 */
export async function fetchVote(voteId: string): Promise<PartyVote | null> {
  const { data, error } = await supabase
    .from('party_votes')
    .select(`${VOTE_COLUMNS}, initiatives(${INITIATIVE_COLUMNS})`)
    .eq('external_id', voteId)
    .maybeSingle();

  if (error) throw error;
  return (data as unknown as PartyVote | null) ?? null;
}

export function useVote(voteId: string | null | undefined) {
  const id = voteId?.trim() || null;

  return useQuery({
    queryKey: ['party-vote', id],
    queryFn: () => fetchVote(id as string),
    enabled: id !== null,
    staleTime: 1000 * 60 * 30,
  });
}
