import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { accentInsensitivePattern } from '@/lib/text';
import {
  AGENDA_EXPORT_COLUMNS,
  AGENDA_LIST_COLUMNS,
  type AgendaEvent,
  type AgendaEventType,
  type AgendaInitiativeRef,
  getAgendaFreshness,
  isMissingTableError,
  lisbonWeekBounds,
  quotePostgrestValue,
  todayInLisbon,
} from './agenda';

export const AGENDA_PAGE_SIZE = 30;
const EXPORT_WEEK_MAX_ROWS = 500;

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

export interface ThisWeekPlenaryResult {
  weekItems: AgendaEvent[];
  nextPlenary: AgendaEvent | null;
  monday: string;
  sunday: string;
  missingTable: boolean;
}

async function fetchAgendaPage(
  filters: AgendaFilters,
  page: number,
  pageSize: number,
  todayIso: string
): Promise<AgendaPageResult> {
  const ascendingDays = filters.mode === 'upcoming';

  // Select lightweight excerpt columns only; search still matches the full `summary` in SQL.
  let query = supabase
    .from('agenda_events')
    .select(AGENDA_LIST_COLUMNS)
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

/** Fetch the full plain-text summary for a single event on demand ("Mostrar tudo"). */
export async function fetchAgendaEventFullSummary(externalId: number): Promise<string | null> {
  const { data, error } = await supabase
    .from('agenda_events')
    .select('summary')
    .eq('external_id', externalId)
    .maybeSingle();

  if (error) throw error;
  return (data as { summary: string | null } | null)?.summary ?? null;
}

export function useAgendaEventSummary(externalId: number, enabled: boolean) {
  return useQuery({
    queryKey: ['agenda-event-summary', externalId],
    queryFn: () => fetchAgendaEventFullSummary(externalId),
    enabled,
    staleTime: 1000 * 60 * 60,
    retry: false,
  });
}

/**
 * Fetch EVERY event matching the active filters inside a full Monday–Sunday week
 * for `.ics` calendar export. Throws on error or incomplete count so a partial
 * file is never silently exported.
 */
export async function fetchAgendaWeekForExport(
  filters: Pick<AgendaFilters, 'type' | 'committee' | 'search'>,
  weekStart: string,
  weekEnd: string
): Promise<AgendaEvent[]> {
  let query = supabase
    .from('agenda_events')
    .select(AGENDA_EXPORT_COLUMNS, { count: 'exact' })
    .gte('event_date', weekStart)
    .lte('event_date', weekEnd)
    .order('event_date', { ascending: true })
    .order('plenary_sort', { ascending: true })
    .order('start_time', { ascending: true, nullsFirst: false })
    .order('order_value', { ascending: true })
    .order('external_id', { ascending: true })
    .limit(EXPORT_WEEK_MAX_ROWS);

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

  const { data, error, count } = await query;

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as unknown as AgendaEvent[];
  if (typeof count === 'number' && rows.length < count) {
    throw new Error('A semana tem mais eventos do que o limite de exportação.');
  }

  return rows;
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
      try {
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
      } catch {
        return null;
      }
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
 * Plenary items for the current Monday–Sunday Lisbon week for the landing page
 * block "Esta semana no Parlamento". When the current week has no plenary, also
 * checks the single next upcoming plenary after Sunday so the block can show
 * "Próximo plenário: <data>".
 */
export function useThisWeekPlenary(limit = 3) {
  const todayIso = todayInLisbon();
  const { monday, sunday } = lisbonWeekBounds(todayIso);

  return useQuery({
    queryKey: ['agenda-this-week-plenary', todayIso, monday, sunday, limit],
    queryFn: async (): Promise<ThisWeekPlenaryResult> => {
      try {
        const { data, error } = await supabase
          .from('agenda_events')
          .select(AGENDA_LIST_COLUMNS)
          .eq('event_type', 'plenary')
          .gte('event_date', todayIso)
          .lte('event_date', sunday)
          .order('event_date', { ascending: true })
          .order('start_time', { ascending: true, nullsFirst: false })
          .order('order_value', { ascending: true })
          .order('external_id', { ascending: true })
          .limit(limit);

        if (error) {
          return { weekItems: [], nextPlenary: null, monday, sunday, missingTable: true };
        }

        const weekItems = (data ?? []) as unknown as AgendaEvent[];
        if (weekItems.length > 0) {
          return { weekItems, nextPlenary: null, monday, sunday, missingTable: false };
        }

        // Current week has no remaining plenary: look up the next scheduled plenary after Sunday
        const { data: nextData, error: nextError } = await supabase
          .from('agenda_events')
          .select(AGENDA_LIST_COLUMNS)
          .eq('event_type', 'plenary')
          .gt('event_date', sunday)
          .order('event_date', { ascending: true })
          .order('start_time', { ascending: true, nullsFirst: false })
          .order('order_value', { ascending: true })
          .order('external_id', { ascending: true })
          .limit(1);

        if (nextError) {
          return { weekItems: [], nextPlenary: null, monday, sunday, missingTable: false };
        }

        const nextPlenary = ((nextData ?? []) as unknown as AgendaEvent[])[0] ?? null;
        return { weekItems: [], nextPlenary, monday, sunday, missingTable: false };
      } catch {
        return { weekItems: [], nextPlenary: null, monday, sunday, missingTable: true };
      }
    },
    staleTime: 1000 * 60 * 15,
    retry: false,
  });
}
