import { useQuery } from '@tanstack/react-query';
import { byShortName, DEPUTY_LIST_COLUMNS, type DeputyListItem } from '../../lib/deputyIndicators';
import { supabase } from '../../lib/supabase';

async function fetchDeputiesByParty(partyId: string): Promise<DeputyListItem[]> {
  const { data, error } = await supabase
    .from('deputy_details')
    .select(DEPUTY_LIST_COLUMNS)
    .eq('party_id', partyId)
    .eq('is_active', true)
    .order('short_name', { ascending: true });

  if (error) {
    console.error('Error fetching deputies by party:', error);
    throw new Error('Erro ao carregar deputados do partido');
  }

  // Sorted again here so that accented names fall in their alphabetical place.
  return ((data as DeputyListItem[] | null) ?? []).sort(byShortName);
}

export function useDeputiesByParty(partyId: string | null) {
  return useQuery({
    queryKey: ['deputies', 'party', partyId],
    queryFn: () => fetchDeputiesByParty(partyId as string),
    enabled: !!partyId,
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
  });
}
