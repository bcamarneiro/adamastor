import { useQuery } from '@tanstack/react-query';
import { CURRENT_LEGISLATURE } from 'shared';
import {
  type DeputyDeclaredPosition,
  type DeputyDeclaredProfile,
  type DeputyInterestsData,
  type DeputyParliamentaryOrgan,
  supabase,
} from '../../lib/supabase';

function isMissingTableError(error: { code?: string | null; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === 'PGRST205' || error.code === '42P01';
}

export interface PublishedProfilesStatus {
  hasAny: boolean;
  missingTable: boolean;
  error: boolean;
}

/**
 * Cheap head/count query cached across deputy pages to distinguish
 * "tables are empty/unmigrated before first sync" from "this deputy is absent
 * from a published file that has rows for the legislature".
 */
export async function fetchHasPublishedProfiles(): Promise<PublishedProfilesStatus> {
  try {
    const { count, error } = await supabase
      .from('deputy_declared_profiles')
      .select('id', { count: 'exact', head: true })
      .eq('legislature', CURRENT_LEGISLATURE);

    if (isMissingTableError(error)) {
      return { hasAny: false, missingTable: true, error: false };
    }
    if (error) {
      return { hasAny: false, missingTable: false, error: true };
    }
    return { hasAny: (count ?? 0) > 0, missingTable: false, error: false };
  } catch {
    return { hasAny: false, missingTable: false, error: true };
  }
}

/**
 * Fetches declared professional activity, positions/functions, and parliamentary organs
 * for a single deputy in the current legislature.
 *
 * Preserves per-query error flags so a failed group query is never silently dropped
 * or misreported as "nada declarado" / "sem registo". If all three new tables are
 * absent from the schema (unmigrated database), returns clean empty state.
 */
export async function fetchDeputyInterests(
  deputyId: string,
  hasAnyProfilesOverride?: boolean
): Promise<DeputyInterestsData> {
  try {
    const [profileResult, positionsResult, organsResult, syncStateResult] = await Promise.all([
      supabase
        .from('deputy_declared_profiles')
        .select('id, deputy_id, cadastro_id, legislature, profession, source_url, synced_at')
        .eq('deputy_id', deputyId)
        .eq('legislature', CURRENT_LEGISLATURE)
        .maybeSingle(),
      supabase
        .from('deputy_declared_positions')
        .select(
          'id, deputy_id, legislature, external_id, description, is_former, sort_order, synced_at'
        )
        .eq('deputy_id', deputyId)
        .eq('legislature', CURRENT_LEGISLATURE)
        .order('is_former', { ascending: true })
        .order('sort_order', { ascending: true })
        .order('external_id', { ascending: true }),
      supabase
        .from('deputy_parliamentary_organs')
        .select(
          'id, deputy_id, legislature, organ_type, organ_external_id, organ_acronym, organ_name, membership_type, roles, synced_at'
        )
        .eq('deputy_id', deputyId)
        .eq('legislature', CURRENT_LEGISLATURE)
        .order('organ_type', { ascending: true })
        .order('organ_name', { ascending: true }),
      supabase
        .from('sync_state')
        .select('last_synced_at')
        .eq('dataset', 'registo_biografico')
        .maybeSingle(),
    ]);

    const fileSyncedAt = syncStateResult.error
      ? null
      : ((syncStateResult.data as { last_synced_at: string | null } | null)?.last_synced_at ??
        null);

    // Unmigrated database: all three new tables do not exist yet.
    const allTablesMissing =
      isMissingTableError(profileResult.error) &&
      isMissingTableError(positionsResult.error) &&
      isMissingTableError(organsResult.error);

    if (allTablesMissing) {
      return {
        profile: null,
        positions: [],
        organs: [],
        profileError: false,
        positionsError: false,
        organsError: false,
        hasAnyProfiles: false,
        profileSyncedAt: null,
        fileSyncedAt: null,
      };
    }

    const profileError = Boolean(profileResult.error);
    const positionsError = Boolean(positionsResult.error);
    const organsError = Boolean(organsResult.error);

    const profile = profileError
      ? null
      : ((profileResult.data as DeputyDeclaredProfile | null) ?? null);
    const positions = positionsError
      ? []
      : ((positionsResult.data as DeputyDeclaredPosition[] | null) ?? []);
    const organs = organsError
      ? []
      : ((organsResult.data as DeputyParliamentaryOrgan[] | null) ?? []);

    return {
      profile,
      positions,
      organs,
      profileError,
      positionsError,
      organsError,
      hasAnyProfiles: Boolean(profile) || Boolean(hasAnyProfilesOverride),
      profileSyncedAt: profile?.synced_at ?? null,
      fileSyncedAt,
    };
  } catch {
    return {
      profile: null,
      positions: [],
      organs: [],
      profileError: true,
      positionsError: true,
      organsError: true,
      hasAnyProfiles: false,
      profileSyncedAt: null,
      fileSyncedAt: null,
    };
  }
}

export function useDeputyInterests(deputyId: string | null) {
  const publishedQuery = useQuery({
    queryKey: ['deputy', 'interests', 'published', CURRENT_LEGISLATURE],
    queryFn: fetchHasPublishedProfiles,
    enabled: !!deputyId,
    retry: false,
    staleTime: 1000 * 60 * 60, // 1 hour - shared across deputy pages
  });

  const deputyQuery = useQuery({
    queryKey: ['deputy', 'interests', deputyId],
    queryFn: () => fetchDeputyInterests(deputyId as string),
    enabled: !!deputyId,
    retry: false,
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
  });

  const waitingForPresence =
    Boolean(deputyId) &&
    (deputyQuery.isPending || (!deputyQuery.data?.profile && publishedQuery.isPending));

  const data: DeputyInterestsData | undefined = deputyQuery.data
    ? {
        ...deputyQuery.data,
        hasAnyProfiles: Boolean(deputyQuery.data.profile) || Boolean(publishedQuery.data?.hasAny),
        profileError:
          deputyQuery.data.profileError ||
          (!deputyQuery.data.profile && Boolean(publishedQuery.data?.error)),
      }
    : undefined;

  return {
    data,
    isPending: waitingForPresence,
    refetch: async () => {
      await Promise.all([publishedQuery.refetch(), deputyQuery.refetch()]);
    },
  };
}
