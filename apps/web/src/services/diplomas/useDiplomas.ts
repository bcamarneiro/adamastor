import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { CURRENT_LEGISLATURE } from 'shared';
import { supabase } from '../../lib/supabase';
import { accentInsensitivePattern } from '../../lib/text';
import { fetchThemeIds, inIdOrder } from '../themes/themeIds';
import {
  type DiplomaBrief,
  type DiplomaDetail,
  type DiplomaListItem,
  type DiplomaPublication,
  type DiplomaPublicationFilter,
  type DiplomaRelatedInitiative,
  type DiplomaRelatedVote,
  type DiplomaSummary,
  type DiplomaTimelineData,
  isMissingRelationError,
} from './diplomas';

export const DIPLOMAS_PAGE_SIZE = 30;

export interface DiplomaFilters {
  type?: string | null;
  status?: DiplomaPublicationFilter | null;
  year?: number | null;
  search?: string;
  /** Only the diplomas of this theme. */
  theme?: string | null;
}

export const DIPLOMA_LIST_COLUMNS =
  'external_id, type, type_code, number, civil_year, session, legislature, title, text_url, is_published_dr, published_at, dr_number, dr_type, dr_url, dar_published_at, dar_number, dar_url, decree_external_id, decree_number, decree_year, activity_date';

const DIPLOMA_BRIEF_COLUMNS =
  'external_id, type, number, civil_year, title, is_published_dr, published_at, dar_published_at';

export interface DiplomasPageResult {
  items: DiplomaListItem[];
  totalCount: number | null;
  unavailable: boolean;
}

export async function fetchDiplomasSummary(
  legislature = CURRENT_LEGISLATURE
): Promise<DiplomaSummary | null> {
  const { data, error } = await supabase.rpc('get_diplomas_summary', {
    p_legislature: legislature,
  });

  if (error) {
    if (isMissingRelationError(error)) return null;
    throw error;
  }

  if (!data || typeof data !== 'object') return null;
  return data as DiplomaSummary;
}

export function useDiplomasSummary(legislature = CURRENT_LEGISLATURE) {
  return useQuery({
    queryKey: ['diplomas-summary', legislature],
    queryFn: () => fetchDiplomasSummary(legislature),
    staleTime: 1000 * 60 * 30,
  });
}

export async function fetchDiplomasPage(
  filters: DiplomaFilters,
  page: number,
  pageSize: number,
  legislature = CURRENT_LEGISLATURE
): Promise<DiplomasPageResult> {
  if (filters.theme) {
    // The theme view picks and orders the diplomas; the table gives the rows themselves.
    const picked = await fetchThemeIds(
      'diplomas',
      filters.theme,
      (q) => {
        let refined = q;
        if (filters.type) refined = refined.eq('type', filters.type);
        if (filters.status === 'published') refined = refined.eq('is_published_dr', true);
        if (filters.status === 'unpublished') {
          refined = refined.eq('is_published_dr', false).neq('type', 'Deliberação');
        }
        if (filters.year) refined = refined.eq('civil_year', filters.year);
        const words = filters.search?.trim();
        if (words) refined = refined.filter('title', 'imatch', accentInsensitivePattern(words));
        return refined
          .order('activity_date', { ascending: false, nullsFirst: false })
          .order('external_id', { ascending: false });
      },
      { from: page * pageSize, to: page * pageSize + pageSize - 1 },
      { count: true, legislature }
    );
    if (picked.unavailable) return { items: [], totalCount: null, unavailable: false };
    if (picked.ids.length === 0) {
      return { items: [], totalCount: picked.totalCount ?? 0, unavailable: false };
    }
    const { data, error } = await supabase
      .from('diplomas')
      .select(DIPLOMA_LIST_COLUMNS)
      .in('external_id', picked.ids);
    if (error) throw error;
    return {
      items: inIdOrder(
        picked.ids,
        (data ?? []) as unknown as DiplomaListItem[],
        (row) => row.external_id
      ),
      totalCount: picked.totalCount,
      unavailable: false,
    };
  }

  let query = supabase
    .from('diplomas')
    .select(DIPLOMA_LIST_COLUMNS, { count: 'exact' })
    .eq('legislature', legislature)
    .is('superseded_by_external_id', null)
    .order('activity_date', { ascending: false, nullsFirst: false })
    .order('external_id', { ascending: false })
    .range(page * pageSize, page * pageSize + pageSize - 1);

  if (filters.type) query = query.eq('type', filters.type);
  if (filters.status === 'published') query = query.eq('is_published_dr', true);
  if (filters.status === 'unpublished') {
    // Deliberações are internal DAR-only acts and never go to Diário da República.
    query = query.eq('is_published_dr', false).neq('type', 'Deliberação');
  }
  if (filters.year) query = query.eq('civil_year', filters.year);
  const search = filters.search?.trim();
  if (search) query = query.filter('title', 'imatch', accentInsensitivePattern(search));

  const { data, error, count } = await query;
  if (error) {
    if (isMissingRelationError(error)) {
      return { items: [], totalCount: null, unavailable: true };
    }
    throw error;
  }

  return {
    items: (data ?? []) as unknown as DiplomaListItem[],
    totalCount: count ?? null,
    unavailable: false,
  };
}

export function useDiplomasList(filters: DiplomaFilters, pageSize = DIPLOMAS_PAGE_SIZE) {
  return useInfiniteQuery({
    queryKey: [
      'diplomas-list',
      filters.type ?? null,
      filters.status ?? null,
      filters.year ?? null,
      filters.search ?? '',
      filters.theme ?? null,
      pageSize,
    ],
    queryFn: ({ pageParam }) => fetchDiplomasPage(filters, pageParam, pageSize),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.items.length === pageSize ? all.length : undefined),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 30,
  });
}

export async function fetchDiplomaDetail(externalId: string): Promise<DiplomaTimelineData | null> {
  const { data, error } = await supabase
    .from('diplomas')
    .select(
      `${DIPLOMA_LIST_COLUMNS}, observations, superseded_by_external_id, publications, diploma_initiatives(initiative_external_id, initiative_number, initiative_type, initiative_text_url)`
    )
    .eq('external_id', externalId)
    .maybeSingle();

  if (error) {
    if (isMissingRelationError(error)) return null;
    throw error;
  }

  if (!data) return null;

  const raw = data as unknown as DiplomaDetail;
  const diploma: DiplomaDetail = {
    ...raw,
    publications: Array.isArray(raw.publications) ? (raw.publications as DiplomaPublication[]) : [],
    diploma_initiatives: Array.isArray(raw.diploma_initiatives) ? raw.diploma_initiatives : [],
  };

  let supersededBy: DiplomaBrief | null = null;
  if (diploma.superseded_by_external_id) {
    const { data: target, error: targetError } = await supabase
      .from('diplomas')
      .select(DIPLOMA_BRIEF_COLUMNS)
      .eq('external_id', diploma.superseded_by_external_id)
      .maybeSingle();
    if (targetError) throw targetError;
    supersededBy = (target as unknown as DiplomaBrief | null) ?? null;
  }

  const initiativeExternalIds = diploma.diploma_initiatives
    .map((ref) => ref.initiative_external_id)
    .filter(Boolean);

  let initiatives: DiplomaRelatedInitiative[] = [];
  let votes: DiplomaRelatedVote[] = [];

  if (initiativeExternalIds.length > 0) {
    const { data: iniRows, error: iniError } = await supabase
      .from('initiatives')
      .select('id, external_id, title, number, type, status, submitted_at')
      .in('external_id', initiativeExternalIds);

    if (iniError) throw iniError;

    initiatives = (iniRows ?? []) as unknown as DiplomaRelatedInitiative[];
    const iniIds = initiatives.map((i) => i.id).filter(Boolean);

    if (iniIds.length > 0) {
      const { data: voteRows, error: voteError } = await supabase
        .from('party_votes')
        .select(
          'external_id, initiative_id, session_number, voted_at, result, is_unanimous, parties_favor, parties_against, parties_abstain'
        )
        .in('initiative_id', iniIds)
        .order('voted_at', { ascending: true });

      if (voteError) throw voteError;

      votes = (voteRows ?? []) as unknown as DiplomaRelatedVote[];
    }
  }

  let lastSyncedAt: string | null = null;
  const { data: syncRow, error: syncError } = await supabase
    .from('sync_state')
    .select('last_synced_at')
    .eq('dataset', 'diplomas')
    .maybeSingle();
  if (!syncError && syncRow) {
    lastSyncedAt = (syncRow as { last_synced_at: string | null }).last_synced_at ?? null;
  }

  return {
    diploma,
    supersededBy,
    initiatives,
    votes,
    lastSyncedAt,
  };
}

export function useDiplomaDetail(externalId: string | null | undefined) {
  const id = externalId?.trim() || null;

  return useQuery({
    queryKey: ['diploma-detail', id],
    queryFn: () => fetchDiplomaDetail(id as string),
    enabled: id !== null,
    retry: 1,
    staleTime: 1000 * 60 * 30,
  });
}

interface LinkedDiplomaRow {
  diplomas: (DiplomaBrief & { superseded_by_external_id: string | null }) | null;
}

/**
 * Finds canonical diplomas originated by an initiative (`IniId` / `initiatives.external_id`).
 * Safely returns an empty array if the `diplomas` tables are not yet populated or migrated.
 */
export async function fetchDiplomasByInitiative(
  initiativeExternalId: string
): Promise<DiplomaBrief[]> {
  const { data, error } = await supabase
    .from('diploma_initiatives')
    .select(`diplomas(${DIPLOMA_BRIEF_COLUMNS}, superseded_by_external_id)`)
    .eq('initiative_external_id', initiativeExternalId);

  if (error) {
    if (isMissingRelationError(error)) return [];
    throw error;
  }

  const rows = (data ?? []) as unknown as LinkedDiplomaRow[];
  const byExternalId = new Map<string, DiplomaBrief>();
  const unresolvedSupersededIds = new Set<string>();

  for (const row of rows) {
    const dip = row.diplomas;
    if (!dip) continue;
    if (dip.superseded_by_external_id === null) {
      byExternalId.set(dip.external_id, {
        external_id: dip.external_id,
        type: dip.type,
        number: dip.number,
        civil_year: dip.civil_year,
        title: dip.title,
        is_published_dr: dip.is_published_dr,
        published_at: dip.published_at,
        dar_published_at: dip.dar_published_at,
      });
    } else {
      unresolvedSupersededIds.add(dip.superseded_by_external_id);
    }
  }

  // If a linked parliamentary record points to a canonical DR diploma not directly
  // returned above, fetch it so the reader lands on the published act without duplicates.
  const missingCanonicalIds = [...unresolvedSupersededIds].filter((id) => !byExternalId.has(id));
  if (missingCanonicalIds.length > 0) {
    const { data: targets, error: targetError } = await supabase
      .from('diplomas')
      .select(DIPLOMA_BRIEF_COLUMNS)
      .in('external_id', missingCanonicalIds);
    if (targetError) throw targetError;
    for (const target of (targets ?? []) as unknown as DiplomaBrief[]) {
      byExternalId.set(target.external_id, target);
    }
  }

  return [...byExternalId.values()].sort((a, b) => {
    const dateA = a.published_at ?? a.dar_published_at ?? '';
    const dateB = b.published_at ?? b.dar_published_at ?? '';
    if (dateA !== dateB) return dateB.localeCompare(dateA);
    return b.external_id.localeCompare(a.external_id);
  });
}

export function useDiplomasByInitiative(initiativeExternalId: string | null | undefined) {
  const id = initiativeExternalId?.trim() || null;

  return useQuery({
    queryKey: ['diplomas-by-initiative', id],
    queryFn: () => fetchDiplomasByInitiative(id as string),
    enabled: id !== null,
    staleTime: 1000 * 60 * 30,
  });
}
