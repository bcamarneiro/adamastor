import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getPartyBadgeBackground } from '../../lib/colors';
import { type DeputyListItem, formatAttendanceRate } from '../../lib/deputyIndicators';

export const DEPUTY_LIST_PAGE_SIZE = 20;

interface DeputyListTableProps {
  /** Already filtered and sorted. */
  deputies: DeputyListItem[];
  page: number;
  onPageChange: (page: number) => void;
}

const headerCell = 'px-4 py-3 text-xs font-medium text-neutral-11 uppercase tracking-wider';

export function DeputyListTable({ deputies, page, onPageChange }: DeputyListTableProps) {
  const total = deputies.length;
  const totalPages = Math.max(1, Math.ceil(total / DEPUTY_LIST_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * DEPUTY_LIST_PAGE_SIZE;
  const visible = deputies.slice(start, start + DEPUTY_LIST_PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-neutral-11">
        <span data-testid="deputy-list-count">
          {total} deputado{total !== 1 ? 's' : ''}
        </span>
        <span>
          Página {currentPage} de {totalPages}
        </span>
      </div>

      <div className="bg-neutral-1 rounded-xl shadow-sm border border-neutral-5 overflow-hidden">
        <table className="w-full" data-testid="deputy-list">
          <thead className="bg-neutral-2 border-b border-neutral-5">
            <tr>
              <th className={`${headerCell} text-left`}>Deputado</th>
              <th className={`${headerCell} text-left hidden sm:table-cell`}>Partido</th>
              <th className={`${headerCell} text-left hidden md:table-cell`}>Distrito</th>
              <th className={`${headerCell} text-right`}>Presenças</th>
              <th className={`${headerCell} text-right`}>Iniciativas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-4">
            {visible.map((deputy) => (
              <tr
                key={deputy.id}
                data-testid="deputy-list-row"
                className="hover:bg-neutral-2 transition-colors"
              >
                <td className="px-4 py-3">
                  <Link
                    to={`/deputado/${deputy.id}`}
                    className="flex items-center gap-3 hover:text-accent-9"
                  >
                    {deputy.photo_url ? (
                      <img
                        src={deputy.photo_url}
                        alt=""
                        loading="lazy"
                        className="w-10 h-10 rounded-full object-cover bg-neutral-4"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '/placeholder-avatar.svg';
                        }}
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-neutral-5 flex items-center justify-center">
                        <span className="text-neutral-9 text-sm">?</span>
                      </div>
                    )}
                    <span className="font-medium text-neutral-12" data-testid="deputy-list-name">
                      {deputy.short_name}
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-3 hidden sm:table-cell">
                  {deputy.party_acronym && (
                    <span
                      className="px-2 py-0.5 rounded-full text-xs font-medium"
                      style={{
                        backgroundColor: getPartyBadgeBackground(deputy.party_color),
                        color: deputy.party_color || 'var(--color-neutral-11)',
                      }}
                    >
                      {deputy.party_acronym}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-sm text-neutral-11 hidden md:table-cell">
                  {deputy.district_name || '-'}
                </td>
                <td
                  className="px-4 py-3 text-right text-sm text-neutral-12 whitespace-nowrap"
                  data-testid="indicator-attendance"
                >
                  {formatAttendanceRate(deputy) ?? (
                    <span className="text-neutral-11">sem dados</span>
                  )}
                </td>
                <td
                  className="px-4 py-3 text-right text-sm text-neutral-12"
                  data-testid="indicator-initiatives"
                >
                  {deputy.proposal_count}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {total === 0 && (
          <p className="p-6 text-center text-sm text-neutral-11">
            Nenhum deputado corresponde a estes filtros.
          </p>
        )}
      </div>

      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 pt-4" aria-label="Páginas da lista">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            aria-label="Página anterior"
            className="p-2 rounded-lg bg-neutral-3 text-neutral-11 hover:bg-neutral-4 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-1">
            {[...Array(Math.min(5, totalPages))].map((_, i) => {
              let pageNum: number;
              if (totalPages <= 5 || currentPage <= 3) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }

              return (
                <button
                  type="button"
                  key={pageNum}
                  onClick={() => onPageChange(pageNum)}
                  aria-current={currentPage === pageNum ? 'page' : undefined}
                  className={`w-10 h-10 rounded-lg font-medium transition-colors ${
                    currentPage === pageNum
                      ? 'bg-accent-9 text-monochrome-white'
                      : 'bg-neutral-3 text-neutral-11 hover:bg-neutral-4'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages}
            aria-label="Página seguinte"
            className="p-2 rounded-lg bg-neutral-3 text-neutral-11 hover:bg-neutral-4 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </nav>
      )}
    </div>
  );
}
