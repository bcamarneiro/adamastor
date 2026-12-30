import { Comparison, useComparisonSides } from '@/components/Comparison/Comparison';
import { OfficialSource } from '@/components/DataSource';
import { SIGNATURES_NOTE } from '@/lib/deputyIndicators';
import { slugify } from '@/lib/slug';
import { useDistrictStats } from '@/services/districts';
import { useCompareDistricts } from '@/services/districts/useCompareDistricts';

export function DistrictComparison() {
  const { data: districts = [], isLoading, error, refetch } = useDistrictStats();
  const sides = useComparisonSides();
  const find = (slug: string) => districts.find((d) => slugify(d.name) === slug) ?? null;
  const comparison = useCompareDistricts(find(sides.a), find(sides.b));

  return (
    <Comparison
      labels={['Primeiro círculo', 'Segundo círculo']}
      placeholder="Escolhe um círculo"
      options={districts.map((d) => ({ value: slugify(d.name), label: d.name }))}
      isLoading={isLoading}
      error={error}
      onRetry={() => refetch()}
      note={
        <>
          {SIGNATURES_NOTE} <OfficialSource />
        </>
      }
      result={
        comparison && {
          metrics: comparison.metrics,
          nameA: comparison.districtA.name,
          nameB: comparison.districtB.name,
        }
      }
    />
  );
}
