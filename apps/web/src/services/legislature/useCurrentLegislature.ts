import { useQuery } from '@tanstack/react-query';
import { legislatureToRoman } from 'shared';
import { supabase } from '../../lib/supabase';

export interface ActiveLegislature {
  number: number;
  roman: string;
}

/**
 * Reads the active legislature from `legislature_config`. When that table has no
 * active row (for instance in a freshly seeded environment), falls back to the
 * highest legislature present in `deputies` or `initiatives` so the number always
 * comes from the database rather than being hardcoded.
 */
export async function fetchActiveLegislature(): Promise<ActiveLegislature | null> {
  const { data: config, error: configError } = await supabase
    .from('legislature_config')
    .select('legislature_number, legislature_roman')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  if (!configError && config?.legislature_number != null) {
    return {
      number: config.legislature_number,
      roman: config.legislature_roman?.trim() || legislatureToRoman(config.legislature_number),
    };
  }

  for (const table of ['deputies', 'initiatives'] as const) {
    const { data, error } = await supabase
      .from(table)
      .select('legislature')
      .order('legislature', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!error && data?.legislature != null) {
      return {
        number: data.legislature,
        roman: legislatureToRoman(data.legislature),
      };
    }
  }

  return null;
}

export function useCurrentLegislature() {
  return useQuery({
    queryKey: ['legislature-config', 'active'],
    queryFn: fetchActiveLegislature,
    staleTime: 1000 * 60 * 60, // 1 hour - legislature changes rarely
    retry: false,
  });
}
