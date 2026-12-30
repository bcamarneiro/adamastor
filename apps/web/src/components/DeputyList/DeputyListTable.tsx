import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { LetterIndex } from '@/components/LetterIndex';
import { PartyMark } from '@/components/PartyMark';
import { type DeputyListItem, formatAttendanceRate } from '@/lib/deputyIndicators';
import { groupByLetter } from '@/lib/letterGroups';

interface DeputyListTableProps {
  /** Already filtered and sorted. */
  deputies: DeputyListItem[];
  /** The list is in alphabetical order, so it can be filed by letter. */
  byName: boolean;
}

const attendanceColumn = 'w-[4.6rem] shrink-0 text-right';
const initiativesColumn = 'w-[4.4rem] shrink-0 text-right';

const captions = (
  <span className="type-narrow flex shrink-0 text-sm">
    <span className={attendanceColumn}>Presenças</span>
    <span className={initiativesColumn}>Iniciativas</span>
  </span>
);

const nameOf = (deputy: DeputyListItem) => deputy.short_name;

function DeputyRow({ deputy }: { deputy: DeputyListItem }) {
  const rate = formatAttendanceRate(deputy);

  return (
    <li data-testid="deputy-list-row" className="break-inside-avoid">
      <Link
        to={`/deputado/${deputy.id}`}
        className="type-narrow flex min-h-11 items-center py-1 text-lg leading-tight hover:bg-yellow hover:text-ink"
      >
        <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
          <span className="min-w-0 sm:flex sm:items-baseline sm:gap-2.5">
            <span data-testid="deputy-list-name" className="block font-semibold">
              {deputy.short_name}
            </span>
            <span className="flex gap-2 text-sm">
              <PartyMark acronym={deputy.party_acronym} color={deputy.party_color} />
              {deputy.district_name && <span>{deputy.district_name}</span>}
            </span>
          </span>
          <span className="leader max-sm:hidden" />
        </span>
        <span className="sr-only">Presenças: </span>
        <span
          data-testid="indicator-attendance"
          className={`${attendanceColumn} ${rate ? 'font-semibold' : 'text-sm'}`}
        >
          {rate ?? 'sem dados'}
        </span>
        <span className="sr-only">Iniciativas: </span>
        <span data-testid="indicator-initiatives" className={`${initiativesColumn} font-semibold`}>
          {deputy.proposal_count}
        </span>
      </Link>
    </li>
  );
}

export function DeputyListTable({ deputies, byName }: DeputyListTableProps) {
  const total = deputies.length;
  const groups = useMemo(() => groupByLetter(deputies, nameOf), [deputies]);

  return (
    <div>
      <p role="status" data-testid="deputy-list-count" className="mb-2 font-semibold">
        {total} deputado{total !== 1 ? 's' : ''}
      </p>

      {total === 0 && (
        <p className="border-neutral-12 border-t-2 py-6">
          Nenhum deputado corresponde a estes filtros.
        </p>
      )}

      {total > 0 && (
        <div data-testid="deputy-list">
          {byName ? (
            <LetterIndex
              groups={groups}
              nameOf={nameOf}
              captions={captions}
              renderItem={(deputy) => <DeputyRow key={deputy.id} deputy={deputy} />}
            />
          ) : (
            <div className="max-w-3xl">
              <div className="sticky top-[var(--header-height)] z-10 flex justify-end border-neutral-12 border-b-2 bg-neutral-1 pt-3 pb-1">
                {captions}
              </div>
              <ul className="pt-1">
                {deputies.map((deputy) => (
                  <DeputyRow key={deputy.id} deputy={deputy} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
