import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import {
  buildDeputySearchExpr,
  type ParliamentDeputy,
  type ParliamentDistrict,
  type ParliamentFilters,
  type ParliamentPageResult,
  type ParliamentParty,
  type ParliamentStatusEntry,
  type ParliamentSummary,
  unwrapRelation,
} from './parliament';

export const PARLIAMENT_PAGE_SIZE = 50;

const DEPUTY_COLUMNS =
  'id, external_id, name, short_name, is_active, mandate_start, mandate_end, legislature';
const PARTY_COLUMNS = 'id, acronym, color';
const DISTRICT_COLUMNS = 'id, name';
const STATUS_COLUMNS = 'status, start_date, end_date';

interface RawParliamentDeputyRow {
  id: string;
  external_id: string;
  name: string;
  short_name: string | null;
  is_active: boolean;
  mandate_start: string | null;
  mandate_end: string | null;
  legislature: number;
  parties:
    | Pick<ParliamentParty, 'id' | 'acronym' | 'color'>
    | Pick<ParliamentParty, 'id' | 'acronym' | 'color'>[]
    | null;
  districts:
    | Pick<ParliamentDistrict, 'id' | 'name'>
    | Pick<ParliamentDistrict, 'id' | 'name'>[]
    | null;
  deputy_status_history?: ParliamentStatusEntry[] | null;
}

function normalizeDeputy(row: RawParliamentDeputyRow): ParliamentDeputy {
  return {
    id: row.id,
    external_id: row.external_id,
    name: row.name,
    short_name: row.short_name,
    is_active: row.is_active,
    mandate_start: row.mandate_start,
    mandate_end: row.mandate_end,
    legislature: row.legislature,
    parties: unwrapRelation(row.parties),
    districts: unwrapRelation(row.districts),
    deputy_status_history: row.deputy_status_history ?? [],
  };
}

export async function fetchParliamentPage(
  filters: ParliamentFilters,
  page: number,
  pageSize: number
): Promise<ParliamentPageResult> {
  const search = filters.search?.trim();
  const partyJoin = filters.party ? 'parties!inner' : 'parties';
  const districtJoin = filters.district ? 'districts!inner' : 'districts';
  const seatedJoin = filters.includeFormer ? ', seated:deputy_status_history!inner(status)' : '';

  let query = supabase
    .from('deputies')
    .select(
      `${DEPUTY_COLUMNS}, ${partyJoin}(${PARTY_COLUMNS}), ${districtJoin}(${DISTRICT_COLUMNS})${seatedJoin}, deputy_status_history(${STATUS_COLUMNS})`,
      { count: 'exact' }
    )
    .order('short_name', { ascending: true, nullsFirst: false })
    .order('name', { ascending: true })
    .order('id', { ascending: true })
    .range(page * pageSize, page * pageSize + pageSize - 1);

  if (filters.legislature != null) {
    query = query.eq('legislature', filters.legislature);
  }
  if (filters.includeFormer) {
    // Only people who actually took a seat (Efetivo, Efetivo Temporário, Efetivo Definitivo).
    // List candidates whose only status is "Suplente" are never returned.
    query = query.ilike('seated.status', '%efetivo%');
  } else {
    query = query.eq('is_active', true);
  }
  if (filters.party) {
    query = query.eq('parties.acronym', filters.party);
  }
  if (filters.district) {
    query = query.eq('districts.name', filters.district);
  }
  if (search) {
    query = query.or(buildDeputySearchExpr(search));
  }

  const { data, error, count } = await query;
  if (error) throw error;

  const items = ((data ?? []) as unknown as RawParliamentDeputyRow[]).map(normalizeDeputy);
  return {
    items,
    totalCount: count ?? null,
  };
}

export function useParliamentDeputies(
  filters: ParliamentFilters,
  options?: { enabled?: boolean; pageSize?: number }
) {
  const pageSize = options?.pageSize ?? PARLIAMENT_PAGE_SIZE;
  const enabled = options?.enabled ?? true;

  return useInfiniteQuery({
    queryKey: [
      'parliament-deputies',
      filters.legislature ?? null,
      filters.search ?? '',
      filters.district ?? null,
      filters.party ?? null,
      Boolean(filters.includeFormer),
      pageSize,
    ],
    queryFn: ({ pageParam }) => fetchParliamentPage(filters, pageParam, pageSize),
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

export async function fetchParliamentSummary(
  legislature?: number | null
): Promise<ParliamentSummary> {
  let countQuery = supabase
    .from('deputies')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true);
  if (legislature != null) {
    countQuery = countQuery.eq('legislature', legislature);
  }

  const [partiesResult, districtsResult, countResult] = await Promise.all([
    supabase
      .from('parties')
      .select('id, acronym, name, color')
      .order('acronym', { ascending: true }),
    supabase.from('districts').select('id, name, slug').order('name', { ascending: true }),
    countQuery,
  ]);

  if (partiesResult.error) throw partiesResult.error;
  if (districtsResult.error) throw districtsResult.error;
  if (countResult.error) throw countResult.error;

  const parties = ((partiesResult.data ?? []) as ParliamentParty[]).sort((a, b) =>
    a.acronym.localeCompare(b.acronym, 'pt')
  );
  const districts = ((districtsResult.data ?? []) as ParliamentDistrict[]).sort((a, b) =>
    a.name.localeCompare(b.name, 'pt')
  );

  return {
    parties,
    districts,
    totalDeputies: countResult.count ?? null,
  };
}

export function useParliamentSummary(legislature?: number | null, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['parliament-summary', legislature ?? null],
    queryFn: () => fetchParliamentSummary(legislature),
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
  });
}
