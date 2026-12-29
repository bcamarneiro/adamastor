import { useQuery } from '@tanstack/react-query';
import { byShortName, DEPUTY_LIST_COLUMNS, type DeputyListItem } from '../../lib/deputyIndicators';
import { supabase } from '../../lib/supabase';

async function fetchActiveDeputies(): Promise<DeputyListItem[]> {
  const { data, error } = await supabase
    .from('deputy_details')
    .select(DEPUTY_LIST_COLUMNS)
    .eq('is_active', true)
    .order('short_name', { ascending: true });

  if (error) {
    console.error('Error fetching deputies:', error);
    throw new Error('Erro ao carregar a lista de deputados');
  }

  return ((data as DeputyListItem[] | null) ?? []).sort(byShortName);
}

/** Every active deputy of the current legislature, alphabetical. */
export function useActiveDeputies() {
  return useQuery({
    queryKey: ['deputies', 'active'],
    queryFn: fetchActiveDeputies,
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
  });
}
