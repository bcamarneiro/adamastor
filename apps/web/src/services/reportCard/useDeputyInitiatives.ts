import { useQuery } from '@tanstack/react-query';
import { CURRENT_LEGISLATURE } from 'shared';
import { supabase } from '../../lib/supabase';

export interface DeputyInitiative {
  external_id: string;
  title: string | null;
  number: string | null;
  type: string | null;
  type_desc: string | null;
  status: string | null;
  submitted_at: string | null;
}

const COLUMNS = 'external_id, title, number, type, type_desc, status, submitted_at';

/**
 * The most recent initiatives of the current legislature that the official
 * record signs with this deputy, as author or co-author. Only `limit` rows
 * travel, found through the author link, never the whole table.
 */
export async function fetchDeputyInitiatives(
  deputyId: string,
  limit: number
): Promise<DeputyInitiative[]> {
  const { data, error } = await supabase
    .from('initiatives')
    .select(`${COLUMNS}, initiative_authors!inner(deputy_id)`)
    .eq('initiative_authors.deputy_id', deputyId)
    .eq('legislature', CURRENT_LEGISLATURE)
    .order('submitted_at', { ascending: false, nullsFirst: false })
    .limit(limit);

  if (error) throw error;
  return ((data ?? []) as unknown as DeputyInitiative[]).map((row) => ({
    external_id: row.external_id,
    title: row.title,
    number: row.number,
    type: row.type,
    type_desc: row.type_desc,
    status: row.status,
    submitted_at: row.submitted_at,
  }));
}

export function useDeputyInitiatives(deputyId: string | null, limit = 5) {
  return useQuery({
    queryKey: ['deputy-initiatives', deputyId, limit],
    queryFn: () => fetchDeputyInitiatives(deputyId as string, limit),
    enabled: deputyId !== null,
    staleTime: 1000 * 60 * 30,
    retry: 1,
  });
}
