import { useState } from 'react';
import { Comparison } from '@/components/Comparison/Comparison';
import type { PartyStats } from '@/lib/supabase';
import { useCompareParties } from '@/services/parties';
import { PartySelector } from './PartySelector';

export function PartyComparison() {
  const [first, setFirst] = useState<PartyStats | null>(null);
  const [second, setSecond] = useState<PartyStats | null>(null);
  const comparison = useCompareParties(first, second);

  return (
    <Comparison
      isEmpty={!first && !second}
      hint="Escolhe dois partidos para veres os indicadores lado a lado."
      compareLabel="Comparar Partidos"
      onReset={() => {
        setFirst(null);
        setSecond(null);
      }}
      result={
        comparison && {
          metrics: comparison.metrics,
          nameA: comparison.partyA.acronym,
          nameB: comparison.partyB.acronym,
          colorA: comparison.partyA.color,
          colorB: comparison.partyB.color,
        }
      }
    >
      <PartySelector
        label="Partido 1"
        selected={first}
        onSelect={setFirst}
        excludeId={second?.id}
      />
      <PartySelector
        label="Partido 2"
        selected={second}
        onSelect={setSecond}
        excludeId={first?.id}
      />
    </Comparison>
  );
}
