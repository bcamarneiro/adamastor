import { type ReactNode, useId } from 'react';
import { ErrorState, LoadingState } from '@/components/data';
import { ComparisonBars, type ComparisonBarsProps } from '@/components/ui/ComparisonBars';
import { useUrlFilters } from '@/hooks/useUrlFilters';

export interface ComparisonOption {
  /** The slug, as in the address of its own page. */
  value: string;
  label: string;
}

interface ComparisonProps {
  /** The two pickers, such as «Primeiro partido» and «Segundo partido». */
  labels: [string, string];
  placeholder: string;
  options: ComparisonOption[];
  /** Null until both sides are picked. */
  result: ComparisonBarsProps | null;
  /** What the figures count and where they come from. Read before the figures. */
  note: ReactNode;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

/** The two sides of a comparison live in the address, so it can be shared. */
export function useComparisonSides() {
  const { get } = useUrlFilters();
  const a = get('a');
  const b = get('b');
  return { a, b: b === a ? '' : b };
}

/** Pick two and read their figures side by side. It declares no winner. */
export function Comparison({
  labels,
  placeholder,
  options,
  result,
  note,
  isLoading,
  error,
  onRetry,
}: ComparisonProps) {
  const id = useId();
  const { set } = useUrlFilters();
  const sides = useComparisonSides();
  const known = (value: string) => (options.some((o) => o.value === value) ? value : '');
  const picked = { a: known(sides.a), b: known(sides.b) };

  if (error) return <ErrorState onRetry={onRetry} />;
  if (isLoading) return <LoadingState count={4} />;

  const picker = (side: 'a' | 'b', label: string) => (
    <div>
      <label htmlFor={`${id}-${side}`} className="mb-1 block font-semibold text-sm">
        {label}
      </label>
      <select
        id={`${id}-${side}`}
        value={picked[side]}
        onChange={(e) => set({ [side]: e.target.value })}
        className="field"
      >
        <option value="">{placeholder}</option>
        {options
          .filter((option) => option.value !== picked[side === 'a' ? 'b' : 'a'])
          .map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
      </select>
    </div>
  );

  return (
    <div>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {picker('a', labels[0])}
        {picker('b', labels[1])}
      </div>

      <div className="mt-4 flex min-h-11 flex-wrap items-center gap-x-5">
        <p role="status">
          {result
            ? `A comparar ${result.nameA} e ${result.nameB}.`
            : picked.a || picked.b
              ? 'Falta escolher o outro lado.'
              : 'Escolhe os dois lados para veres os indicadores.'}
        </p>
        {(picked.a || picked.b) && (
          <button type="button" onClick={() => set({ a: null, b: null })} className="link min-h-11">
            Limpar escolhas
          </button>
        )}
      </div>

      {result && (
        <section aria-labelledby={`${id}-title`} className="mt-6 border-neutral-12 border-t-2 pt-3">
          <h2 id={`${id}-title`} className="text-xl md:text-2xl">
            Indicadores lado a lado
          </h2>
          <p className="mt-2 mb-7 max-w-[65ch]" data-testid="comparison-note">
            Os números ficam lado a lado, sem vencedor: cada indicador mede uma coisa diferente.{' '}
            {note}
          </p>
          <ComparisonBars {...result} />
        </section>
      )}
    </div>
  );
}
