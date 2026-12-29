import { useQuery } from '@tanstack/react-query';
import { byShortName, DEPUTY_LIST_COLUMNS, type DeputyListItem } from '../../lib/deputyIndicators';
import { supabase } from '../../lib/supabase';

async function fetchDeputiesByDistrict(districtId: string): Promise<DeputyListItem[]> {
  const { data, error } = await supabase
    .from('deputy_details')
    .select(DEPUTY_LIST_COLUMNS)
    .eq('district_id', districtId)
    .eq('is_active', true)
    .order('short_name', { ascending: true });

  if (error) {
    console.error('Error fetching deputies:', error);
    throw new Error('Erro ao carregar deputados');
  }

  // Sorted again here so that accented names fall in their alphabetical place.
  return ((data as DeputyListItem[] | null) ?? []).sort(byShortName);
}

export function useDeputiesByDistrict(districtId: string | null) {
  return useQuery({
    queryKey: ['deputies', 'district', districtId],
    queryFn: () => fetchDeputiesByDistrict(districtId as string),
    enabled: !!districtId,
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
  });
}
