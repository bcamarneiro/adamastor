import { useQuery } from '@tanstack/react-query';
import { averageAttendance } from '../../lib/deputyIndicators';
import { type DistrictStats, supabase } from '../../lib/supabase';

// The view also has an average score, which the site does not read, and an average
// attendance that counts deputies without records as 0 %: that one is computed here.
const DISTRICT_STATS_COLUMNS = 'id, name, seat_count, active_deputies';

type DistrictStatsRow = Omit<DistrictStats, 'total_proposals' | 'avg_attendance_rate'>;

interface DeputyRow {
  district_id: string | null;
  proposal_count: number | null;
  attendance_rate: number | null;
  meetings_total: number | null;
}

/**
 * Adds up the initiatives of the active deputies of each district.
 * The district view has no such total, so it is computed here.
 */
export function sumProposalsByDistrict(
  rows: Pick<DeputyRow, 'district_id' | 'proposal_count'>[]
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const row of rows) {
    if (!row.district_id) continue;
    totals.set(row.district_id, (totals.get(row.district_id) ?? 0) + (row.proposal_count ?? 0));
  }
  return totals;
}

/** Alphabetical order, with the proposals total and the average attendance attached to each district. */
export function buildDistrictStats(
  districts: DistrictStatsRow[],
  deputies: DeputyRow[]
): DistrictStats[] {
  const totals = sumProposalsByDistrict(deputies);
  return districts
    .map((district) => ({
      ...district,
      total_proposals: totals.get(district.id) ?? 0,
      avg_attendance_rate: averageAttendance(deputies.filter((d) => d.district_id === district.id)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
}

async function fetchDeputyRows(): Promise<DeputyRow[]> {
  const { data, error } = await supabase
    .from('deputy_details')
    .select('district_id, proposal_count, attendance_rate, meetings_total')
    .eq('is_active', true);

  if (error) {
    console.error('Error fetching the deputies of the districts:', error);
    throw new Error('Erro ao carregar os deputados dos distritos');
  }
  return data || [];
}

async function fetchDistrictStats(): Promise<DistrictStats[]> {
  const [{ data, error }, deputies] = await Promise.all([
    supabase.from('district_stats').select(DISTRICT_STATS_COLUMNS).order('name'),
    fetchDeputyRows(),
  ]);

  if (error) {
    console.error('Error fetching district stats:', error);
    throw new Error('Erro ao carregar estatisticas dos distritos');
  }

  return buildDistrictStats(data || [], deputies);
}

export function useDistrictStats() {
  return useQuery({
    queryKey: ['districts', 'stats'],
    queryFn: fetchDistrictStats,
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
  });
}
