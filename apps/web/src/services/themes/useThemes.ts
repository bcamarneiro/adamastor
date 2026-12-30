import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { CURRENT_LEGISLATURE } from 'shared';
import { supabase } from '@/lib/supabase';
import { accentInsensitivePattern } from '@/lib/text';
import { todayInLisbon } from '@/services/agenda/agenda';
import { isMissingTableError } from '@/services/petitions/petitions';
import type { VoteResult } from '@/services/votes/votes';
import {
  type ItemTheme,
  sortItemThemes,
  summariseThemeCounts,
  THEME_KINDS,
  THEME_PAGE_SIZE,
  type ThemeCountsRow,
  type ThemeCountsSummary,
  type ThemeKind,
  type ThemeRowByKind,
} from './themes';

const STALE_TIME = 1000 * 60 * 30;

const COUNT_COLUMNS =
  'theme, legislature, initiatives, votes, diplomas, petitions, questions, classified_at';

/** Counts per theme, aggregated in the database. `null` when there is nothing classified yet. */
async function fetchThemeCounts(): Promise<ThemeCountsSummary | null> {
  const { data, error } = await supabase
    .from('theme_counts')
    .select(COUNT_COLUMNS)
    .eq('legislature', CURRENT_LEGISLATURE);
  if (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
  return summariseThemeCounts((data ?? []) as unknown as ThemeCountsRow[]);
}

export function useThemeCounts() {
  return useQuery({
    queryKey: ['theme-counts', CURRENT_LEGISLATURE],
    queryFn: fetchThemeCounts,
    staleTime: STALE_TIME,
  });
}

export interface ThemeListFilters {
  /** Words of the title or subject. */
  search?: string;
  /** Votes only. */
  result?: VoteResult | null;
  /** Initiatives only: also those that already have a vote. */
  includeVoted?: boolean;
}

interface ListQuery {
  columns: string;
  /** The column the search looks at. */
  text: string;
  order: { column: string; ascending: boolean }[];
}

const LIST_QUERIES: Record<ThemeKind, ListQuery> = {
  votes: {
    columns:
      'external_id, session_number, voted_at, result, is_unanimous, parties_favor, parties_against, parties_abstain, initiative_external_id, initiative_number, initiative_type, initiative_title',
    text: 'initiative_title',
    order: [
      { column: 'voted_at', ascending: false },
      { column: 'external_id', ascending: false },
    ],
  },
  initiatives: {
    columns: 'external_id, number, type, type_desc, title, status, submitted_at, has_vote',
    text: 'title',
    order: [
      { column: 'submitted_at', ascending: false },
      { column: 'external_id', ascending: false },
    ],
  },
  diplomas: {
    columns: 'external_id, type, number, civil_year, title, is_published_dr, published_at, dr_url',
    text: 'title',
    order: [
      { column: 'published_at', ascending: false },
      { column: 'external_id', ascending: false },
    ],
  },
  agenda: {
    columns:
      'external_id, event_date, start_time, all_day, title, subtitle, event_type, committee, official_url',
    text: 'title',
    order: [
      { column: 'event_date', ascending: true },
      { column: 'plenary_sort', ascending: true },
      { column: 'start_time', ascending: true },
      { column: 'external_id', ascending: true },
    ],
  },
  petitions: {
    columns:
      'external_id, number, session, legislature_roman, subject, status, entered_at, signatures',
    text: 'subject',
    order: [
      { column: 'entered_at', ascending: false },
      { column: 'external_id', ascending: false },
    ],
  },
  questions: {
    columns:
      'external_id, number, legislature_roman, session, subject, submitted_at, official_url, entity_names',
    text: 'subject',
    order: [
      { column: 'submitted_at', ascending: false },
      { column: 'external_id', ascending: false },
    ],
  },
};

async function fetchThemeListPage<K extends ThemeKind>(
  kind: K,
  theme: string,
  filters: ThemeListFilters,
  page: number,
  pageSize: number
): Promise<ThemeRowByKind[K][]> {
  const query = LIST_QUERIES[kind];
  const view = THEME_KINDS.find((candidate) => candidate.id === kind)?.view ?? '';

  let q = supabase
    .from(view)
    .select(query.columns)
    .eq('theme', theme)
    .eq('legislature', CURRENT_LEGISLATURE);

  const search = filters.search?.trim();
  if (search) q = q.filter(query.text, 'imatch', accentInsensitivePattern(search));
  if (kind === 'votes' && filters.result) q = q.eq('result', filters.result);
  if (kind === 'initiatives' && !filters.includeVoted) q = q.eq('has_vote', false);
  if (kind === 'diplomas') q = q.eq('is_published_dr', true);
  if (kind === 'agenda') q = q.gte('event_date', todayInLisbon());

  for (const { column, ascending } of query.order) {
    q = q.order(column, { ascending, nullsFirst: false });
  }

  const { data, error } = await q.range(page * pageSize, page * pageSize + pageSize - 1);
  if (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
  return (data ?? []) as unknown as ThemeRowByKind[K][];
}

/** One list of a theme page, 30 rows at a time. */
export function useThemeList<K extends ThemeKind>(
  kind: K,
  theme: string | undefined,
  filters: ThemeListFilters = {},
  pageSize = THEME_PAGE_SIZE
) {
  return useInfiniteQuery({
    queryKey: [
      'theme-list',
      kind,
      theme,
      filters.search ?? '',
      filters.result ?? null,
      filters.includeVoted ?? false,
      pageSize,
    ],
    queryFn: ({ pageParam }) =>
      fetchThemeListPage(kind, theme as string, filters, pageParam, pageSize),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length === pageSize ? all.length : undefined),
    enabled: Boolean(theme),
    // Keep the rows while a filter changes, but never show one kind's rows as another's.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === kind && previousQuery.queryKey[2] === theme
        ? previous
        : undefined,
    staleTime: STALE_TIME,
  });
}

/**
 * The themes of one item, for the labels on its own page. `null` while the item was not
 * classified yet (or the table is not there): the page then shows no label at all.
 */
async function fetchItemThemes(itemType: string, externalId: string): Promise<ItemTheme[] | null> {
  const { data, error } = await supabase
    .from('theme_items')
    .select('theme, official_signal, keyword')
    .eq('item_type', itemType)
    .eq('external_id', externalId);
  if (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
  const rows = (data ?? []) as unknown as ItemTheme[];
  return rows.length > 0 ? sortItemThemes(rows) : null;
}

export type ThemedItemType = 'initiative' | 'diploma' | 'petition';

/**
 * The themes shown on the page of one record. A vote has the themes of the
 * initiative that was voted, so the vote page asks by initiative.
 */
export function useItemThemes(itemType: ThemedItemType, externalId: string | null | undefined) {
  return useQuery({
    queryKey: ['item-themes', itemType, externalId],
    queryFn: () => fetchItemThemes(itemType, externalId as string),
    enabled: Boolean(externalId),
    staleTime: STALE_TIME,
    retry: false,
  });
}
