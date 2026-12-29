import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { accentInsensitivePattern } from '@/lib/text';
import {
  AGENDA_EVENT_COLUMNS,
  type AgendaEvent,
  type AgendaEventType,
  type AgendaInitiativeRef,
  getAgendaFreshness,
  isMissingTableError,
  quotePostgrestValue,
  todayInLisbon,
} from './agenda';

export const AGENDA_PAGE_SIZE = 30;

export interface AgendaFilters {
  mode: 'upcoming' | 'past';
  type?: AgendaEventType | null;
  committee?: string | null;
  search?: string;
}

export interface AgendaPageResult {
  events: AgendaEvent[];
  missingTable: boolean;
}

async function fetchAgendaPage(
  filters: AgendaFilters,
  page: number,
  pageSize: number,
  todayIso: string
): Promise<AgendaPageResult> {
  const ascendingDays = filters.mode === 'upcoming';

  let query = supabase
    .from('agenda_events')
    .select(AGENDA_EVENT_COLUMNS)
    .order('event_date', { ascending: ascendingDays })
    .order('plenary_sort', { ascending: true })
    .order('start_time', { ascending: true, nullsFirst: false })
    .order('order_value', { ascending: true })
    .order('external_id', { ascending: true })
    .range(page * pageSize, page * pageSize + pageSize - 1);

  if (filters.mode === 'upcoming') {
    query = query.gte('event_date', todayIso);
  } else {
    query = query.lt('event_date', todayIso);
  }

  if (filters.type) {
    query = query.eq('event_type', filters.type);
  }

  if (filters.committee) {
    query = query.eq('committee', filters.committee);
  }

  const search = filters.search?.trim();
  if (search) {
    const pattern = quotePostgrestValue(accentInsensitivePattern(search));
    query = query.or(
      `title.imatch.${pattern},summary.imatch.${pattern},committee.imatch.${pattern},section.imatch.${pattern}`
    );
  }

  const { data, error } = await query;

  if (error) {
    if (isMissingTableError(error)) {
      return { events: [], missingTable: true };
    }
    throw error;
  }

  return {
    events: (data ?? []) as unknown as AgendaEvent[],
    missingTable: false,
  };
}

export function useAgendaEvents(filters: AgendaFilters, pageSize = AGENDA_PAGE_SIZE) {
  const todayIso = todayInLisbon();

  return useInfiniteQuery({
    queryKey: [
      'agenda-events',
      filters.mode,
      todayIso,
      filters.type ?? null,
      filters.committee ?? null,
      filters.search ?? '',
      pageSize,
    ],
    queryFn: ({ pageParam }) => fetchAgendaPage(filters, pageParam, pageSize, todayIso),
    initialPageParam: 0,
    getNextPageParam: (last, all) =>
      !last.missingTable && last.events.length === pageSize ? all.length : undefined,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 15,
    retry: (failureCount, err) => !isMissingTableError(err) && failureCount < 1,
  });
}

/** Distinct committee/organ names from the SQL `agenda_committees` view. */
export function useAgendaCommittees() {
  return useQuery({
    queryKey: ['agenda-committees'],
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from('agenda_committees')
        .select('committee')
        .order('committee', { ascending: true });

      if (error) {
        if (isMissingTableError(error)) return [];
        throw error;
      }

      return (data ?? [])
        .map((row: { committee: string | null }) => row.committee)
        .filter((name): name is string => Boolean(name));
    },
    staleTime: 1000 * 60 * 60,
    retry: false,
  });
}

/** Last check & last change timestamps for the `agenda` dataset from `sync_state`. */
export function useAgendaFreshness() {
  const query = useQuery({
    queryKey: ['agenda-freshness'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sync_state')
        .select('last_synced_at, last_changed_at')
        .eq('dataset', 'agenda')
        .maybeSingle();

      if (error) {
        if (isMissingTableError(error)) return null;
        throw error;
      }

      return data as { last_synced_at: string | null; last_changed_at: string | null } | null;
    },
    staleTime: 1000 * 60 * 30,
    retry: false,
  });

  return {
    ...query,
    status: getAgendaFreshness(query.data),
  };
}

/**
 * Look up only the initiatives referenced by currently loaded agenda events,
 * so we only link to `/initiatives/:id/details` for initiatives we actually hold.
 */
export function useAgendaInitiatives(externalIds: string[]) {
  const uniqueIds = [...new Set(externalIds)].sort();

  return useQuery({
    queryKey: ['agenda-initiatives', uniqueIds],
    queryFn: async (): Promise<Map<string, AgendaInitiativeRef>> => {
      const { data, error } = await supabase
        .from('initiatives')
        .select('external_id, type, number, title')
        .in('external_id', uniqueIds);

      if (error) {
        if (isMissingTableError(error)) return new Map();
        throw error;
      }

      const map = new Map<string, AgendaInitiativeRef>();
      for (const row of (data ?? []) as AgendaInitiativeRef[]) {
        map.set(String(row.external_id), row);
      }
      return map;
    },
    enabled: uniqueIds.length > 0,
    staleTime: 1000 * 60 * 60,
    retry: false,
  });
}

/**
 * Next upcoming plenary items for the neutral landing-page block
 * "Esta semana no Parlamento". Silently returns [] if the table is missing or empty.
 */
export function useUpcomingPlenaryItems(limit = 3) {
  const todayIso = todayInLisbon();

  return useQuery({
    queryKey: ['agenda-upcoming-plenary', todayIso, limit],
    queryFn: async (): Promise<AgendaEvent[]> => {
      try {
        const { data, error } = await supabase
          .from('agenda_events')
          .select(AGENDA_EVENT_COLUMNS)
          .eq('event_type', 'plenary')
          .gte('event_date', todayIso)
          .order('event_date', { ascending: true })
          .order('start_time', { ascending: true, nullsFirst: false })
          .order('order_value', { ascending: true })
          .order('external_id', { ascending: true })
          .limit(limit);

        if (error) {
          return [];
        }

        return (data ?? []) as unknown as AgendaEvent[];
      } catch {
        return [];
      }
    },
    staleTime: 1000 * 60 * 15,
    retry: false,
  });
}
