import { MapPin, RotateCcw, Scale } from 'lucide-react';
import { useState } from 'react';
import { ComparisonBars } from '@/components/ui/ComparisonBars';
import type { DistrictStats } from '@/lib/supabase';
import { useCompareDistricts } from '@/services/districts/useCompareDistricts';
import { DistrictSelector } from './DistrictSelector';

export function DistrictComparison() {
  const [districtA, setDistrictA] = useState<DistrictStats | null>(null);
  const [districtB, setDistrictB] = useState<DistrictStats | null>(null);
  const [showResults, setShowResults] = useState(false);

  const comparison = useCompareDistricts(districtA, districtB);

  const handleCompare = () => {
    if (districtA && districtB) {
      setShowResults(true);
    }
  };

  const handleReset = () => {
    setDistrictA(null);
    setDistrictB(null);
    setShowResults(false);
  };

  const canCompare = districtA && districtB && !showResults;

  return (
    <div className="space-y-6">
      {/* Selection Phase */}
      {!showResults && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <DistrictSelector
              label="Distrito 1"
              selected={districtA}
              onSelect={setDistrictA}
              excludeId={districtB?.id}
            />
            <DistrictSelector
              label="Distrito 2"
              selected={districtB}
              onSelect={setDistrictB}
              excludeId={districtA?.id}
            />
          </div>

          {canCompare && (
            <button
              onClick={handleCompare}
              className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-accent-9 text-monochrome-white rounded-xl hover:bg-accent-10 transition-colors font-bold text-lg"
            >
              <Scale className="w-6 h-6" />
              Comparar Distritos
            </button>
          )}

          {!districtA && !districtB && (
            <div className="bg-neutral-3 rounded-xl p-6 text-center">
              <MapPin className="w-12 h-12 text-neutral-9 mx-auto mb-3" />
              <h3 className="font-semibold text-neutral-12 mb-2">Escolhe dois distritos</h3>
              <p className="text-neutral-11 text-sm">
                Procura e seleciona dois distritos para ver os indicadores dos seus deputados lado a
                lado
              </p>
            </div>
          )}
        </>
      )}

      {/* Results Phase */}
      {showResults && comparison && (
        <div className="space-y-6">
          {/* Comparison Bars */}
          <div className="bg-neutral-1 rounded-xl p-6 border border-neutral-5">
            <h3 className="font-semibold text-neutral-12 mb-4 text-center">
              Indicadores lado a lado
            </h3>
            <ComparisonBars
              metrics={comparison.metrics}
              nameA={comparison.districtA.name}
              nameB={comparison.districtB.name}
            />
          </div>

          <p className="text-sm text-neutral-10 text-center" data-testid="comparison-note">
            Os números ficam lado a lado, sem vencedor: cada indicador mede uma coisa diferente.
          </p>

          {/* Reset Button */}
          <button
            onClick={handleReset}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-neutral-3 text-neutral-11 rounded-xl hover:bg-neutral-4 transition-colors font-medium"
          >
            <RotateCcw className="w-5 h-5" />
            Nova Comparação
          </button>
        </div>
      )}
    </div>
  );
}
