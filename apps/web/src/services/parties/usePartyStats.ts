import { useQuery } from '@tanstack/react-query';
import { averageAttendance } from '../../lib/deputyIndicators';
import { type PartyStats, supabase } from '../../lib/supabase';

// The view also has an average score, which the site does not read, and an average
// attendance that counts deputies without records as 0 %: that one is computed here.
const PARTY_STATS_COLUMNS =
  'id, acronym, name, color, deputy_count, total_proposals, total_interventions';

type PartyStatsRow = Omit<PartyStats, 'avg_attendance_rate'>;

interface DeputyRow {
  party_id: string | null;
  attendance_rate: number | null;
  meetings_total: number | null;
}

/** Attaches to each party the average attendance of its deputies with records. */
export function buildPartyStats(parties: PartyStatsRow[], deputies: DeputyRow[]): PartyStats[] {
  return sortParties(
    parties.map((party) => ({
      ...party,
      avg_attendance_rate: averageAttendance(deputies.filter((d) => d.party_id === party.id)),
    }))
  );
}

/** Most deputies first; parties with the same number go in alphabetical order. */
export function sortParties(parties: PartyStats[]): PartyStats[] {
  return [...parties].sort(
    (a, b) => b.deputy_count - a.deputy_count || a.acronym.localeCompare(b.acronym, 'pt')
  );
}

async function fetchPartyStats(): Promise<PartyStats[]> {
  const [parties, deputies] = await Promise.all([
    supabase
      .from('party_stats')
      .select(PARTY_STATS_COLUMNS)
      .order('deputy_count', { ascending: false })
      .order('acronym', { ascending: true }),
    supabase
      .from('deputy_details')
      .select('party_id, attendance_rate, meetings_total')
      .eq('is_active', true),
  ]);

  if (parties.error || deputies.error) {
    console.error('Error fetching party stats:', parties.error ?? deputies.error);
    throw new Error('Erro ao carregar estatisticas dos partidos');
  }

  return buildPartyStats(parties.data || [], deputies.data || []);
}

export function usePartyStats() {
  return useQuery({
    queryKey: ['parties', 'stats'],
    queryFn: fetchPartyStats,
    staleTime: 1000 * 60 * 60, // 1 hour - data syncs daily
  });
}
