import type { ReactNode } from 'react';
import { CURRENT_LEGISLATURE_ROMAN } from 'shared';

/**
 * Some pages still read a file from an earlier legislature. Say so, with the
 * way to the current figures, instead of letting old data pass for new.
 */
export function PastLegislatureNote({
  legislature,
  children,
}: {
  /** Roman numeral that comes with the data, e.g. «XVI». */
  legislature?: string;
  children?: ReactNode;
}) {
  if (!legislature || legislature === CURRENT_LEGISLATURE_ROMAN) return null;
  return (
    <p className="mb-8 max-w-[70ch] border-2 border-neutral-12 p-4" role="note">
      <strong>Dados da {legislature} Legislatura, que já terminou.</strong> {children}
    </p>
  );
}
