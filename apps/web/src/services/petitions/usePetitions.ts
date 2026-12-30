import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { CURRENT_LEGISLATURE } from 'shared';
import { supabase } from '@/lib/supabase';
import { accentInsensitivePattern } from '@/lib/text';
import { fetchThemeIds, inIdOrder } from '@/services/themes/themeIds';
import {
  computePetitionFacts,
  isMissingTableError,
  type OriginatedInitiative,
  type PetitionCommitteeStep,
  type PetitionDetail,
  type PetitionFactRow,
  type PetitionFacts,
  type PetitionListItem,
  SHOW_PETITION_AUTHOR,
} from './petitions';

export const PETITIONS_PAGE_SIZE = 30;

export interface PetitionFilters {
  search?: string;
  status?: string | null;
  year?: number | null;
  /** Only the petitions of this theme. */
  theme?: string | null;
}

/**
 * List columns deliberately omit `author` so private citizens' names are never
 * requested, filtered, or rendered in the directory list.
 */
const LIST_COLUMNS =
  'id, external_id, number, session, legislature, legislature_roman, subject, status, entered_at, signatures, initial_signatures, debate_at, archived_at';

const DETAIL_BASE_COLUMNS = `${LIST_COLUMNS}, text_url, observations, originated_initiative_external_ids, documents, links`;

const DETAIL_COLUMNS = SHOW_PETITION_AUTHOR
  ? `${DETAIL_BASE_COLUMNS}, author`
  : DETAIL_BASE_COLUMNS;

const STEP_COLUMNS =
  'id, petition_id, committee_external_id, committee_name, committee_number, step_order, status, referred_at, admitted_at, reopened_at, sent_to_par_at, archived_at, hearings, final_reports, documents';

async function fetchPetitionsPage(
  filters: PetitionFilters,
  page: number,
  pageSize: number
): Promise<PetitionListItem[]> {
  if (filters.theme) {
    // The theme view picks and orders the petitions (it has no author column either); the
    // table gives the rows themselves.
    const { ids } = await fetchThemeIds(
      'petitions',
      filters.theme,
      (refined) => {
        let next = refined;
        const words = filters.search?.trim();
        if (words) next = next.filter('subject', 'imatch', accentInsensitivePattern(words));
        if (filters.status) next = next.eq('status', filters.status);
        if (filters.year) {
          next = next
            .gte('entered_at', `${filters.year}-01-01`)
            .lte('entered_at', `${filters.year}-12-31`);
        }
        return next
          .order('entered_at', { ascending: false, nullsFirst: false })
          .order('external_id', { ascending: false });
      },
      { from: page * pageSize, to: page * pageSize + pageSize - 1 }
    );
    if (ids.length === 0) return [];
    const { data, error } = await supabase
      .from('petitions')
      .select(LIST_COLUMNS)
      .in('external_id', ids);
    if (error) throw error;
    return inIdOrder(ids, (data ?? []) as unknown as PetitionListItem[], (row) => row.external_id);
  }

  let q = supabase
    .from('petitions')
    .select(LIST_COLUMNS)
    .eq('legislature', CURRENT_LEGISLATURE)
    .order('entered_at', { ascending: false, nullsFirst: false })
    .order('external_id', { ascending: false })
    .range(page * pageSize, page * pageSize + pageSize - 1);

  const search = filters.search?.trim();
  if (search) {
    // Search applies ONLY to `subject`, never to `author`.
    q = q.filter('subject', 'imatch', accentInsensitivePattern(search));
  }
  if (filters.status) {
    q = q.eq('status', filters.status);
  }
  if (filters.year) {
    q = q.gte('entered_at', `${filters.year}-01-01`).lte('entered_at', `${filters.year}-12-31`);
  }

  const { data, error } = await q;
  if (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
  return (data ?? []) as unknown as PetitionListItem[];
}

export function usePetitionsList(filters: PetitionFilters, pageSize = PETITIONS_PAGE_SIZE) {
  return useInfiniteQuery({
    queryKey: [
      'petitions-list',
      filters.search ?? '',
      filters.status ?? null,
      filters.year ?? null,
      filters.theme ?? null,
      pageSize,
    ],
    queryFn: ({ pageParam }) => fetchPetitionsPage(filters, pageParam, pageSize),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length === pageSize ? all.length : undefined),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 30,
  });
}

export interface PetitionFactsResult {
  facts: PetitionFacts | null;
  dataDate: string | null;
  unavailable: boolean;
}

async function fetchPetitionFacts(): Promise<PetitionFactsResult> {
  const [petitionsRes, syncRes] = await Promise.all([
    supabase
      .from('petitions')
      .select('status, entered_at, archived_at, updated_at')
      .eq('legislature', CURRENT_LEGISLATURE),
    supabase.from('sync_state').select('last_synced_at').eq('dataset', 'peticoes').maybeSingle(),
  ]);

  if (petitionsRes.error) {
    if (isMissingTableError(petitionsRes.error)) {
      return { facts: null, dataDate: null, unavailable: true };
    }
    throw petitionsRes.error;
  }

  const rows = (petitionsRes.data ?? []) as unknown as PetitionFactRow[];
  const facts = computePetitionFacts(rows);
  const syncDate =
    !syncRes.error && syncRes.data?.last_synced_at ? (syncRes.data.last_synced_at as string) : null;

  return {
    facts,
    dataDate: syncDate ?? facts?.latestUpdatedAt ?? null,
    unavailable: rows.length === 0,
  };
}

export function usePetitionFacts() {
  return useQuery({
    queryKey: ['petitions-facts', CURRENT_LEGISLATURE],
    queryFn: fetchPetitionFacts,
    staleTime: 1000 * 60 * 30,
  });
}

export interface PetitionDetailResult {
  petition: PetitionDetail;
  steps: PetitionCommitteeStep[];
  originatedInitiatives: OriginatedInitiative[];
}

async function fetchPetitionDetail(externalId: string): Promise<PetitionDetailResult | null> {
  const { data: petitionRow, error: petitionError } = await supabase
    .from('petitions')
    .select(DETAIL_COLUMNS)
    .eq('external_id', externalId)
    .maybeSingle();

  if (petitionError) {
    if (isMissingTableError(petitionError)) return null;
    throw petitionError;
  }
  if (!petitionRow) return null;

  const petition = petitionRow as unknown as PetitionDetail;

  const stepsPromise = supabase
    .from('petition_committee_steps')
    .select(STEP_COLUMNS)
    .eq('petition_id', petition.id)
    .order('step_order', { ascending: true });

  const initiativeIds = petition.originated_initiative_external_ids ?? [];
  const initiativesPromise =
    initiativeIds.length > 0
      ? supabase
          .from('initiatives')
          .select('external_id, number, type, title, status')
          .in('external_id', initiativeIds)
      : Promise.resolve({ data: [], error: null });

  const [stepsRes, initiativesRes] = await Promise.all([stepsPromise, initiativesPromise]);

  const steps =
    stepsRes.error && isMissingTableError(stepsRes.error)
      ? []
      : ((stepsRes.data ?? []) as unknown as PetitionCommitteeStep[]);
  if (stepsRes.error && !isMissingTableError(stepsRes.error)) {
    throw stepsRes.error;
  }

  const originatedInitiatives =
    initiativesRes.error || !initiativesRes.data
      ? []
      : (initiativesRes.data as unknown as OriginatedInitiative[]);

  return {
    petition,
    steps,
    originatedInitiatives,
  };
}

export function usePetitionDetail(externalId: string | null) {
  return useQuery({
    queryKey: ['petition-detail', externalId],
    queryFn: () => fetchPetitionDetail(externalId as string),
    enabled: Boolean(externalId),
    staleTime: 1000 * 60 * 30,
  });
}
