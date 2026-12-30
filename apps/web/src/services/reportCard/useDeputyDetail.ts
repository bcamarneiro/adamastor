import { useQuery } from '@tanstack/react-query';
import { type DeputyDetail, supabase } from '../../lib/supabase';

/** Postgres: the text is not a valid uuid. */
const INVALID_ID = '22P02';

/** Null when there is no such deputy. Any other failure throws, so it can be tried again. */
export async function fetchDeputyById(deputyId: string): Promise<DeputyDetail | null> {
  const { data, error } = await supabase
    .from('deputy_details')
    .select('*')
    .eq('id', deputyId)
    .maybeSingle();

  if (error) {
    if (error.code === INVALID_ID) return null;
    console.error('Error fetching deputy:', error);
    throw new Error('Erro ao carregar deputado');
  }

  return data;
}

export function useDeputyDetail(deputyId: string | null) {
  return useQuery({
    queryKey: ['deputy', deputyId],
    queryFn: () => fetchDeputyById(deputyId as string),
    enabled: !!deputyId,
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
  });
}
