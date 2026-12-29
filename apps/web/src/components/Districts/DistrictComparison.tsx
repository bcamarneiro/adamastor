import { useState } from 'react';
import { Comparison } from '@/components/Comparison/Comparison';
import type { DistrictStats } from '@/lib/supabase';
import { useCompareDistricts } from '@/services/districts/useCompareDistricts';
import { DistrictSelector } from './DistrictSelector';

export function DistrictComparison() {
  const [first, setFirst] = useState<DistrictStats | null>(null);
  const [second, setSecond] = useState<DistrictStats | null>(null);
  const comparison = useCompareDistricts(first, second);

  return (
    <Comparison
      isEmpty={!first && !second}
      hint="Escolhe dois distritos para veres os indicadores lado a lado."
      compareLabel="Comparar Distritos"
      onReset={() => {
        setFirst(null);
        setSecond(null);
      }}
      result={
        comparison && {
          metrics: comparison.metrics,
          nameA: comparison.districtA.name,
          nameB: comparison.districtB.name,
        }
      }
    >
      <DistrictSelector
        label="Distrito 1"
        selected={first}
        onSelect={setFirst}
        excludeId={second?.id}
      />
      <DistrictSelector
        label="Distrito 2"
        selected={second}
        onSelect={setSecond}
        excludeId={first?.id}
      />
    </Comparison>
  );
}
