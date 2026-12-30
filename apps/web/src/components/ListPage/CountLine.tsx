import type { ReactNode } from 'react';

interface CountLineProps {
  /** How many rows, of how many, and in which order. Announced when it changes. */
  children: ReactNode;
  /** Shown only while a filter is on. */
  onClear?: (() => void) | null;
  /** What can be done with the filtered list, such as downloading it. */
  actions?: ReactNode;
}

/** The sentence between the filters and the list. */
export function CountLine({ children, onClear, actions }: CountLineProps) {
  return (
    <div
      data-testid="list-count"
      className="mb-3 flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2"
    >
      <p role="status" className="font-semibold">
        {children}
      </p>
      {onClear && (
        <button type="button" onClick={onClear} className="link min-h-11">
          Limpar filtros
        </button>
      )}
      {actions}
    </div>
  );
}
