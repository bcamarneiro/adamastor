import { Comparison, useComparisonSides } from '@/components/Comparison/Comparison';
import { OfficialSource } from '@/components/DataSource';
import { SIGNATURES_NOTE } from '@/lib/deputyIndicators';
import { slugify } from '@/lib/slug';
import { useCompareParties, usePartyStats } from '@/services/parties';

export function PartyComparison() {
  const { data: parties = [], isLoading, error, refetch } = usePartyStats();
  const sides = useComparisonSides();
  const find = (slug: string) => parties.find((p) => slugify(p.acronym) === slug) ?? null;
  const comparison = useCompareParties(find(sides.a), find(sides.b));

  return (
    <Comparison
      labels={['Primeiro partido', 'Segundo partido']}
      placeholder="Escolhe um partido"
      options={[...parties]
        .sort((a, b) => a.acronym.localeCompare(b.acronym, 'pt'))
        .map((p) => ({ value: slugify(p.acronym), label: `${p.acronym}, ${p.name}` }))}
      isLoading={isLoading}
      error={error}
      onRetry={() => refetch()}
      note={
        <>
          {SIGNATURES_NOTE} Intervenções: o total que o Parlamento publica para cada partido, nos
          debates em plenário. <OfficialSource />
        </>
      }
      result={
        comparison && {
          metrics: comparison.metrics,
          nameA: comparison.partyA.acronym,
          nameB: comparison.partyB.acronym,
          colorA: comparison.partyA.color,
          colorB: comparison.partyB.color,
        }
      }
    />
  );
}
