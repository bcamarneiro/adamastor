import { type ReactNode, useState } from 'react';
import { OfficialSource } from '@/components/DataSource';
import { ComparisonBars, type ComparisonBarsProps } from '@/components/ui/ComparisonBars';
import { SIGNATURES_NOTE } from '@/lib/deputyIndicators';

interface ComparisonProps {
  /** The two pickers. */
  children: ReactNode;
  /** Null until both sides are picked. */
  result: ComparisonBarsProps | null;
  /** Nothing is picked yet. */
  isEmpty: boolean;
  hint: string;
  compareLabel: string;
  onReset: () => void;
}

/** Pick two, then read their figures side by side. It declares no winner. */
export function Comparison({
  children,
  result,
  isEmpty,
  hint,
  compareLabel,
  onReset,
}: ComparisonProps) {
  const [showResults, setShowResults] = useState(false);

  if (showResults && result) {
    return (
      <div>
        <div className="border-neutral-12 border-t-2 pt-3">
          <h2 className="mb-5 text-xl md:text-2xl">Indicadores lado a lado</h2>
          <ComparisonBars {...result} />
        </div>
        <p className="mt-8 max-w-[65ch]" data-testid="comparison-note">
          Os números ficam lado a lado, sem vencedor: cada indicador mede uma coisa diferente.{' '}
          {SIGNATURES_NOTE} <OfficialSource />
        </p>
        <button
          type="button"
          onClick={() => {
            onReset();
            setShowResults(false);
          }}
          className="btn-outline mt-6"
        >
          Nova Comparação
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="grid items-start gap-6 md:grid-cols-2">{children}</div>
      {isEmpty && <p className="mt-6 max-w-[65ch]">{hint}</p>}
      {result && (
        <button type="button" onClick={() => setShowResults(true)} className="btn mt-6">
          {compareLabel}
        </button>
      )}
    </div>
  );
}
