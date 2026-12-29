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

/**
 * Fetches declared professional activity, positions/functions, and parliamentary organs
 * for a single deputy in the current legislature.
 *
 * Preserves per-query error flags so a failed group query is never silently dropped
 * or misreported as "nada declarado" / "sem registo". If all three new tables are
 * absent from the schema (unmigrated database), returns clean absent state.
 */
export async function fetchDeputyInterests(deputyId: string): Promise<DeputyInterestsData> {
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
      profileSyncedAt: null,
      fileSyncedAt: null,
    };
  }
}

export function useDeputyInterests(deputyId: string | null) {
  return useQuery({
    queryKey: ['deputy', 'interests', deputyId],
    queryFn: () => fetchDeputyInterests(deputyId as string),
    enabled: !!deputyId,
    retry: false,
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
  });
}
