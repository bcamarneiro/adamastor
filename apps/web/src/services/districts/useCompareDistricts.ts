import { useMemo } from 'react';
import type { ComparisonMetric } from '@/types/comparison';
import type { DistrictStats } from '../../lib/supabase';

export type { ComparisonMetric };

export interface DistrictComparisonResult {
  districtA: DistrictStats;
  districtB: DistrictStats;
  metrics: ComparisonMetric[];
}

export function districtComparisonMetrics(
  districtA: DistrictStats,
  districtB: DistrictStats
): ComparisonMetric[] {
  return [
    {
      label: 'Deputados ativos',
      valueA: districtA.active_deputies,
      valueB: districtB.active_deputies,
    },
    {
      label: 'Assinaturas em iniciativas',
      valueA: districtA.total_proposals,
      valueB: districtB.total_proposals,
    },
    {
      label: 'Presenças (média)',
      valueA: districtA.avg_attendance_rate ?? null,
      valueB: districtB.avg_attendance_rate ?? null,
      decimals: 1,
      suffix: ' %',
    },
  ];
}

/**
 * Puts the indicators of two districts side by side. It declares no winner.
 */
export function useCompareDistricts(
  districtA: DistrictStats | null,
  districtB: DistrictStats | null
): DistrictComparisonResult | null {
  return useMemo(() => {
    if (!districtA || !districtB) return null;
    return { districtA, districtB, metrics: districtComparisonMetrics(districtA, districtB) };
  }, [districtA, districtB]);
}
