import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { CURRENT_LEGISLATURE } from 'shared';
import { supabase } from '../../lib/supabase';
import { isMissingRelationError } from '../diplomas/diplomas';
import type { DecreeFilter, DecreeProcess, DecreeProcessSummary } from './decrees';

export const DECREES_PAGE_SIZE = 30;

/** Column names as in supabase/migrations/20261230120000_add_decree_processes.sql. */
export const DECREE_COLUMNS =
  'decree_key, decree_external_id, legislature, decree_number, title, version, previous_decree_key, next_decree_key, law_external_id, initiative_external_ids, steps, is_vetoed, is_promulgated, is_awaiting_promulgation, is_confirmed_after_veto, first_step_at, last_step_at';

const FILTER_COLUMN: Record<DecreeFilter, string> = {
  vetoed: 'is_vetoed',
  awaiting: 'is_awaiting_promulgation',
  confirmed: 'is_confirmed_after_veto',
};

export interface DecreesPageResult {
  items: DecreeProcess[];
  totalCount: number | null;
  /** The table has not been created in this database yet. */
  unavailable: boolean;
}

function normalise(rows: unknown): DecreeProcess[] {
  if (!Array.isArray(rows)) return [];
  return (rows as DecreeProcess[]).map((row) => ({
    ...row,
    steps: Array.isArray(row.steps) ? row.steps : [],
    initiative_external_ids: Array.isArray(row.initiative_external_ids)
      ? row.initiative_external_ids
      : [],
  }));
}

export async function fetchDecreeSummary(
  legislature = CURRENT_LEGISLATURE
): Promise<DecreeProcessSummary | null> {
  const { data, error } = await supabase.rpc('get_decree_processes_summary', {
    p_legislature: legislature,
  });
  if (error) {
    if (isMissingRelationError(error)) return null;
    throw error;
  }
  if (!data || typeof data !== 'object') return null;
  return data as DecreeProcessSummary;
}

export function useDecreeSummary(legislature = CURRENT_LEGISLATURE) {
  return useQuery({
    queryKey: ['decree-summary', legislature],
    queryFn: () => fetchDecreeSummary(legislature),
    staleTime: 1000 * 60 * 30,
  });
}

export async function fetchDecreesPage(
  filter: DecreeFilter | null,
  page: number,
  pageSize: number,
  legislature = CURRENT_LEGISLATURE
): Promise<DecreesPageResult> {
  let query = supabase
    .from('decree_processes')
    .select(DECREE_COLUMNS, { count: 'exact' })
    .eq('legislature', legislature)
    .order('last_step_at', { ascending: false, nullsFirst: false })
    .order('decree_key', { ascending: false })
    .range(page * pageSize, page * pageSize + pageSize - 1);

  if (filter) query = query.eq(FILTER_COLUMN[filter], true);

  const { data, error, count } = await query;
  if (error) {
    if (isMissingRelationError(error)) return { items: [], totalCount: null, unavailable: true };
    throw error;
  }
  return { items: normalise(data), totalCount: count ?? null, unavailable: false };
}

export function useDecreesList(filter: DecreeFilter | null, pageSize = DECREES_PAGE_SIZE) {
  return useInfiniteQuery({
    queryKey: ['decrees-list', filter, pageSize],
    queryFn: ({ pageParam }) => fetchDecreesPage(filter, pageParam, pageSize),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.items.length === pageSize ? all.length : undefined),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 30,
  });
}

async function fetchDecreesContaining(
  column: 'related_diploma_external_ids' | 'initiative_external_ids',
  externalId: string
): Promise<DecreeProcess[]> {
  const { data, error } = await supabase
    .from('decree_processes')
    .select(DECREE_COLUMNS)
    .contains(column, [externalId])
    .order('first_step_at', { ascending: true, nullsFirst: false })
    .order('decree_key', { ascending: true });
  if (error) {
    if (isMissingRelationError(error)) return [];
    throw error;
  }
  return normalise(data);
}

/** Every decree in the chain of a diploma record: the decree, its other version and the law. */
export function fetchDecreesByDiploma(diplomaExternalId: string): Promise<DecreeProcess[]> {
  return fetchDecreesContaining('related_diploma_external_ids', diplomaExternalId);
}

export function useDecreesByDiploma(diplomaExternalId: string | null | undefined) {
  const id = diplomaExternalId?.trim() || null;
  return useQuery({
    queryKey: ['decrees-by-diploma', id],
    queryFn: () => fetchDecreesByDiploma(id as string),
    enabled: id !== null,
    staleTime: 1000 * 60 * 30,
  });
}

/** Every decree that came out of an initiative (Parliament's `IniId`). */
export function fetchDecreesByInitiative(initiativeExternalId: string): Promise<DecreeProcess[]> {
  return fetchDecreesContaining('initiative_external_ids', initiativeExternalId);
}

export function useDecreesByInitiative(initiativeExternalId: string | null | undefined) {
  const id = initiativeExternalId?.trim() || null;
  return useQuery({
    queryKey: ['decrees-by-initiative', id],
    queryFn: () => fetchDecreesByInitiative(id as string),
    enabled: id !== null,
    staleTime: 1000 * 60 * 30,
  });
}
