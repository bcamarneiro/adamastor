import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { DataStatusSummary, SyncStateRow } from './dataStatus';

export interface DataStatusResult {
  syncRows: SyncStateRow[];
  summary: DataStatusSummary | null;
}

const SYNC_STATE_COLUMNS = 'dataset, hash, file_size, last_synced_at, last_changed_at';

const SUMMARY_COLUMNS = [
  'active_deputies_total',
  'deputies_total',
  'parties_total',
  'districts_total',
  'initiatives_total',
  'party_votes_total',
  'plenary_meetings_total',
  'plenary_attendance_total',
  'deputy_biographies_total',
  'deputy_roles_total',
  'deputy_party_history_total',
  'deputy_status_history_total',
  'latest_attendance_at',
  'latest_biography_at',
  'deputies_without_photo',
  'deputies_without_biography',
  'deputies_without_attendance',
  'initiatives_without_votes',
  'votes_without_party_detail',
].join(', ');

/** PostgREST / Postgres error codes indicating the optional summary view is not yet migrated. */
function isMissingRelationError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST200') {
    return true;
  }
  return Boolean(
    error.message && /data_status_summary|does not exist|schema cache/i.test(error.message)
  );
}

async function fetchDataStatus(): Promise<DataStatusResult> {
  const [syncResult, summaryResult] = await Promise.all([
    supabase.from('sync_state').select(SYNC_STATE_COLUMNS).order('dataset', { ascending: true }),
    supabase.from('data_status_summary').select(SUMMARY_COLUMNS).maybeSingle(),
  ]);

  if (syncResult.error) {
    console.error('Error fetching sync_state:', syncResult.error);
    throw new Error('Não foi possível carregar o estado da sincronização.');
  }

  let summary: DataStatusSummary | null = null;
  if (summaryResult.error) {
    // Graceful fallback when the view has not been migrated yet: page still works and shows "sem dados".
    if (!isMissingRelationError(summaryResult.error)) {
      console.error('Error fetching data_status_summary:', summaryResult.error);
    }
  } else {
    summary = (summaryResult.data as unknown as DataStatusSummary | null) ?? null;
  }

  return {
    syncRows: (syncResult.data ?? []) as SyncStateRow[],
    summary,
  };
}

/** Loads sync_state rows and the single-row aggregated data_status_summary view for /dados. */
export function useDataStatus() {
  return useQuery({
    queryKey: ['data-status'],
    queryFn: fetchDataStatus,
    staleTime: 1000 * 60 * 15,
  });
}
