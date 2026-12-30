import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { signaturesLabel } from '@/lib/deputyIndicators';

const column = 'md:w-28 md:shrink-0 md:text-right';
// On a phone the words go under every figure, so all rows have the same height.
const attendanceColumn =
  'max-md:flex max-md:flex-col-reverse max-md:justify-end md:w-36 md:shrink-0 md:text-right';
const attendanceLabel = 'max-md:text-sm max-md:lowercase md:sr-only';

interface FigureRowProps {
  to: string;
  testId: string;
  name: ReactNode;
  detail?: ReactNode;
  deputies: number;
  /** What the deputies are called after the number, such as «deputados ativos». */
  deputiesLabel: string;
  /** Initiatives added up deputy by deputy. */
  signatures: number;
  attendance: number | null;
}

/** The column titles of a list of FigureRow. On a phone each figure carries its own words. */
export function FigureCaptions() {
  return (
    <div
      aria-hidden="true"
      className="type-narrow hidden justify-end border-neutral-12 border-b-2 pb-1 text-sm md:flex"
    >
      <span className={column}>Deputados</span>
      <span className={column}>Assinaturas</span>
      <span className="md:w-36 md:shrink-0 md:text-right">Presenças (média)</span>
    </div>
  );
}

/** One party or one constituency, with its three counts. Never coloured, never ranked. */
export function FigureRow({
  to,
  testId,
  name,
  detail,
  deputies,
  deputiesLabel,
  signatures,
  attendance,
}: FigureRowProps) {
  return (
    <Link
      to={to}
      data-testid={testId}
      className="type-narrow block py-3 leading-tight hover:bg-yellow hover:text-ink md:flex md:min-h-12 md:items-center md:py-1.5"
    >
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 md:flex-nowrap">
        <span className="font-semibold text-xl">{name}</span>
        {detail && <span className="min-w-0 text-sm">{detail}</span>}
        <span className="leader max-md:hidden" />
      </span>
      <span className="mt-1 grid grid-cols-3 gap-x-3 md:mt-0 md:flex md:gap-x-0 md:text-lg">
        <span data-testid="deputy-count" className={column}>
          <span className="font-semibold">{deputies}</span>
          <span className="max-md:block max-md:text-sm md:sr-only"> {deputiesLabel}</span>
        </span>
        <span data-testid="total-signatures" className={column}>
          <span className="font-semibold">{signatures}</span>
          <span className="max-md:block max-md:text-sm md:sr-only">
            {' '}
            {signaturesLabel(signatures)}
          </span>
        </span>
        {attendance === null ? (
          <span className={attendanceColumn}>
            <span className={attendanceLabel}>
              Presenças (média)<span className="max-md:hidden">: </span>
            </span>
            <span>sem dados</span>
          </span>
        ) : (
          <span data-testid="avg-attendance" className={attendanceColumn}>
            <span className={attendanceLabel}>
              Presenças (média)<span className="max-md:hidden">: </span>
            </span>
            <span className="font-semibold">{attendance.toFixed(0)} %</span>
          </span>
        )}
      </span>
    </Link>
  );
}
