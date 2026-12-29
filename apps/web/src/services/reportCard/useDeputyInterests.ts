import { useQuery } from '@tanstack/react-query';
import { CURRENT_LEGISLATURE } from 'shared';
import {
  type DeputyDeclaredPosition,
  type DeputyDeclaredProfile,
  type DeputyInterestsData,
  type DeputyParliamentaryOrgan,
  supabase,
} from '../../lib/supabase';

const EMPTY_INTERESTS: DeputyInterestsData = {
  profile: null,
  positions: [],
  organs: [],
  syncedAt: null,
};

function latestTimestamp(values: Array<string | null | undefined>): string | null {
  let latest: string | null = null;
  let latestMs = Number.NEGATIVE_INFINITY;

  for (const value of values) {
    if (!value) continue;
    const ms = Date.parse(value);
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latest = value;
    }
  }

  return latest;
}

/**
 * Fetches declared professional activity, positions/functions, and parliamentary organs
 * for a single deputy in the current legislature.
 *
 * Gracefully returns empty data if the tables are empty or not yet migrated,
 * so the UI shows "sem dados" without crashing or throwing.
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

    const profile = profileResult.error
      ? null
      : ((profileResult.data as DeputyDeclaredProfile | null) ?? null);
    const positions = positionsResult.error
      ? []
      : ((positionsResult.data as DeputyDeclaredPosition[] | null) ?? []);
    const organs = organsResult.error
      ? []
      : ((organsResult.data as DeputyParliamentaryOrgan[] | null) ?? []);
    const datasetSyncedAt = syncStateResult.error
      ? null
      : ((syncStateResult.data as { last_synced_at: string | null } | null)?.last_synced_at ??
        null);

    const syncedAt = latestTimestamp([
      profile?.synced_at,
      ...positions.map((p) => p.synced_at),
      ...organs.map((o) => o.synced_at),
      datasetSyncedAt,
    ]);

    return {
      profile,
      positions,
      organs,
      syncedAt,
    };
  } catch {
    return EMPTY_INTERESTS;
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
