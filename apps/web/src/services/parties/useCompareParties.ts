import { useMemo } from 'react';
import type { ComparisonMetric } from '@/types/comparison';
import type { PartyStats } from '../../lib/supabase';

export type { ComparisonMetric };

export interface PartyComparisonResult {
  partyA: PartyStats;
  partyB: PartyStats;
  metrics: ComparisonMetric[];
}

function proposalsPerDeputy(party: PartyStats): number | null {
  if (party.deputy_count <= 0) return null;
  return (party.total_proposals ?? 0) / party.deputy_count;
}

export function partyComparisonMetrics(partyA: PartyStats, partyB: PartyStats): ComparisonMetric[] {
  return [
    { label: 'Deputados', valueA: partyA.deputy_count, valueB: partyB.deputy_count },
    {
      label: 'Assinaturas em iniciativas',
      valueA: partyA.total_proposals ?? 0,
      valueB: partyB.total_proposals ?? 0,
    },
    {
      label: 'Assinaturas por deputado',
      valueA: proposalsPerDeputy(partyA),
      valueB: proposalsPerDeputy(partyB),
      decimals: 1,
    },
    {
      label: 'Intervenções em plenário (total)',
      valueA: partyA.total_interventions ?? null,
      valueB: partyB.total_interventions ?? null,
    },
    {
      label: 'Presenças (média)',
      valueA: partyA.avg_attendance_rate ?? null,
      valueB: partyB.avg_attendance_rate ?? null,
      decimals: 1,
      suffix: ' %',
    },
  ];
}

/**
 * Puts the indicators of two parties side by side. It declares no winner.
 */
export function useCompareParties(
  partyA: PartyStats | null,
  partyB: PartyStats | null
): PartyComparisonResult | null {
  return useMemo(() => {
    if (!partyA || !partyB) return null;
    return { partyA, partyB, metrics: partyComparisonMetrics(partyA, partyB) };
  }, [partyA, partyB]);
}
