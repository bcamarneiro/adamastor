import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { getFreshness } from './freshness';

async function fetchLastSynced(): Promise<Array<string | null>> {
  const { data, error } = await supabase.from('sync_state').select('last_synced_at');

  if (error) {
    console.error('Error fetching sync_state:', error);
    throw new Error('Erro ao carregar a data dos dados');
  }

  return (data ?? []).map((row: { last_synced_at: string | null }) => row.last_synced_at);
}

/** When the data was last synced from the Parliament, and whether that is too old. */
export function useDataFreshness() {
  const query = useQuery({
    queryKey: ['dataFreshness'],
    queryFn: fetchLastSynced,
    staleTime: 1000 * 60 * 30,
  });

  return { ...query, freshness: query.data ? getFreshness(query.data) : null };
}
