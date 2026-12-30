import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { accentInsensitivePattern } from '@/lib/text';
import { unwrapRelation } from '@/services/parliament/parliament';
import { fetchThemeIds, inIdOrder } from '@/services/themes/themeIds';
import {
  buildTypeFilterExpr,
  type InitiativeAuthor,
  type InitiativeFilters,
  type InitiativeRecord,
  type InitiativesPageResult,
  type InitiativeVote,
  isUuid,
  sortVotesNewestFirst,
} from './initiatives';

export const INITIATIVES_PAGE_SIZE = 30;

const INITIATIVE_COLUMNS =
  'id, external_id, title, number, type, type_desc, status, submitted_at, legislature, source_url';
const VOTE_COLUMNS =
  'id, external_id, session_number, voted_at, result, is_unanimous, parties_favor, parties_against, parties_abstain';
const AUTHOR_SELECT = 'initiative_authors(deputies(id, name, short_name, parties(acronym, color)))';

interface RawAuthorRow {
  deputies:
    | {
        id: string;
        name: string;
        short_name: string | null;
        parties:
          | { acronym: string; color: string | null }
          | { acronym: string; color: string | null }[]
          | null;
      }
    | {
        id: string;
        name: string;
        short_name: string | null;
        parties:
          | { acronym: string; color: string | null }
          | { acronym: string; color: string | null }[]
          | null;
      }[]
    | null;
}

interface RawInitiativeRow {
  id: string;
  external_id: string;
  title: string;
  number: string | null;
  type: string | null;
  type_desc: string | null;
  status: string | null;
  submitted_at: string | null;
  legislature: number;
  source_url: string | null;
  party_votes?: InitiativeVote[] | null;
  initiative_authors?: RawAuthorRow[] | null;
}

function normalizeAuthors(rows: RawAuthorRow[] | null | undefined): InitiativeAuthor[] {
  if (!rows?.length) return [];
  const seen = new Set<string>();
  const authors: InitiativeAuthor[] = [];

  for (const row of rows) {
    const deputy = unwrapRelation(row.deputies);
    if (!deputy || seen.has(deputy.id)) continue;
    seen.add(deputy.id);
    const party = unwrapRelation(deputy.parties);
    authors.push({
      id: deputy.id,
      name: deputy.name,
      short_name: deputy.short_name,
      party_acronym: party?.acronym ?? null,
      party_color: party?.color ?? null,
    });
  }

  return authors.sort((a, b) =>
    (a.short_name || a.name).localeCompare(b.short_name || b.name, 'pt')
  );
}

function normalizeInitiative(row: RawInitiativeRow): InitiativeRecord {
  return {
    id: row.id,
    external_id: row.external_id,
    title: row.title,
    number: row.number,
    type: row.type,
    type_desc: row.type_desc,
    status: row.status,
    submitted_at: row.submitted_at,
    legislature: row.legislature,
    source_url: row.source_url,
    party_votes: sortVotesNewestFirst(row.party_votes ?? []),
    authors: row.initiative_authors ? normalizeAuthors(row.initiative_authors) : undefined,
  };
}

export async function fetchInitiativesPage(
  filters: InitiativeFilters,
  page: number,
  pageSize: number
): Promise<InitiativesPageResult> {
  const search = filters.search?.trim();
  const status = filters.status?.trim();
  const voteJoin = filters.withVotes ? 'party_votes!inner' : 'party_votes';

  if (filters.theme) {
    // The theme view picks and orders the initiatives; the table gives the rows themselves.
    const { ids, totalCount } = await fetchThemeIds(
      'initiatives',
      filters.theme,
      (q) => {
        let refined = q;
        if (filters.type) refined = refined.or(buildTypeFilterExpr(filters.type));
        if (status) refined = refined.filter('status', 'imatch', accentInsensitivePattern(status));
        if (search) refined = refined.filter('title', 'imatch', accentInsensitivePattern(search));
        if (filters.withVotes) refined = refined.eq('has_vote', true);
        return refined
          .order('submitted_at', { ascending: false, nullsFirst: false })
          .order('external_id', { ascending: false });
      },
      { from: page * pageSize, to: page * pageSize + pageSize - 1 },
      { count: true, legislature: filters.legislature ?? null }
    );
    if (ids.length === 0) return { items: [], totalCount: totalCount ?? 0 };
    const { data, error } = await supabase
      .from('initiatives')
      .select(`${INITIATIVE_COLUMNS}, party_votes(${VOTE_COLUMNS})`)
      .in('external_id', ids);
    if (error) throw error;
    const rows = ((data ?? []) as unknown as RawInitiativeRow[]).map(normalizeInitiative);
    return { items: inIdOrder(ids, rows, (row) => row.external_id), totalCount };
  }

  let query = supabase
    .from('initiatives')
    .select(`${INITIATIVE_COLUMNS}, ${voteJoin}(${VOTE_COLUMNS})`, { count: 'exact' })
    .order('submitted_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range(page * pageSize, page * pageSize + pageSize - 1);

  if (filters.legislature != null) {
    query = query.eq('legislature', filters.legislature);
  }
  if (filters.type) {
    query = query.or(buildTypeFilterExpr(filters.type));
  }
  if (status) {
    query = query.filter('status', 'imatch', accentInsensitivePattern(status));
  }
  if (search) {
    query = query.filter('title', 'imatch', accentInsensitivePattern(search));
  }

  const { data, error, count } = await query;
  if (error) throw error;

  const items = ((data ?? []) as unknown as RawInitiativeRow[]).map(normalizeInitiative);
  return {
    items,
    totalCount: count ?? null,
  };
}

export function useInitiatives(
  filters: InitiativeFilters = {},
  options?: { enabled?: boolean; pageSize?: number }
) {
  const pageSize = options?.pageSize ?? INITIATIVES_PAGE_SIZE;
  const enabled = options?.enabled ?? true;

  return useInfiniteQuery({
    queryKey: [
      'initiatives',
      filters.legislature ?? null,
      filters.search ?? '',
      filters.type ?? null,
      filters.status ?? null,
      Boolean(filters.withVotes),
      filters.theme ?? null,
      pageSize,
    ],
    queryFn: ({ pageParam }) => fetchInitiativesPage(filters, pageParam, pageSize),
    initialPageParam: 0,
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((sum, page) => sum + page.items.length, 0);
      if (last.totalCount !== null) {
        return loaded < last.totalCount ? all.length : undefined;
      }
      return last.items.length === pageSize ? all.length : undefined;
    },
    placeholderData: keepPreviousData,
    enabled,
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
    retry: 1,
  });
}

export async function fetchInitiativeById(idParam: string): Promise<InitiativeRecord | null> {
  let query = supabase
    .from('initiatives')
    .select(`${INITIATIVE_COLUMNS}, party_votes(${VOTE_COLUMNS}), ${AUTHOR_SELECT}`);

  if (isUuid(idParam)) {
    query = query.or(`id.eq.${idParam},external_id.eq.${idParam}`);
  } else {
    query = query.eq('external_id', idParam);
  }

  const { data, error } = await query.limit(1).maybeSingle();
  if (error) throw error;
  if (!data) return null;

  return normalizeInitiative(data as unknown as RawInitiativeRow);
}

export function useInitiativeDetail(idParam: string | undefined) {
  const trimmed = idParam?.trim();

  return useQuery({
    queryKey: ['initiative', trimmed ?? null],
    queryFn: () => fetchInitiativeById(trimmed as string),
    enabled: Boolean(trimmed),
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
    retry: 1,
  });
}
