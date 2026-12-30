import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import type { MinistryQuestionSummary } from 'shared';
import {
  formatDays,
  type MinistrySortField,
  type SortDirection,
  sortMinistrySummaries,
} from '@/services/questions';

interface MinistrySummaryTableProps {
  rows: readonly MinistryQuestionSummary[];
  selectedEntity: string | null;
  onSelectEntity: (entity: string | null) => void;
  unattributedEntityCount: number;
}

const SORT_LABELS: Record<MinistrySortField, string> = {
  entity: 'entidade',
  sent: 'perguntas enviadas',
  answered: 'perguntas respondidas',
  overdue: 'perguntas com prazo ultrapassado',
  median: 'mediana de resposta',
};

const COLUMNS: Array<{
  field: MinistrySortField;
  label: string;
  align: 'left' | 'right';
}> = [
  { field: 'entity', label: 'Entidade', align: 'left' },
  { field: 'sent', label: 'Enviadas', align: 'right' },
  { field: 'answered', label: 'Respondidas', align: 'right' },
  { field: 'overdue', label: 'Prazo ultrapassado', align: 'right' },
  { field: 'median', label: 'Mediana de resposta', align: 'right' },
];

export function MinistrySummaryTable({
  rows,
  selectedEntity,
  onSelectEntity,
  unattributedEntityCount,
}: MinistrySummaryTableProps) {
  const [sortField, setSortField] = useState<MinistrySortField>('entity');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const sorted = sortMinistrySummaries(rows, sortField, sortDirection);

  const handleSort = (field: MinistrySortField) => {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'entity' ? 'asc' : 'desc');
    }
  };

  const orderDescription =
    sortField === 'entity'
      ? sortDirection === 'asc'
        ? 'ordem alfabética (A–Z)'
        : 'ordem alfabética inversa (Z–A)'
      : `${SORT_LABELS[sortField]} (${sortDirection === 'desc' ? 'do maior para o menor' : 'do menor para o maior'})`;

  return (
    <div className="min-w-0">
      <p className="mb-3 text-neutral-10 text-sm">
        Ordenado por {orderDescription}. Clica num cabeçalho para reordenar; clica numa entidade
        para filtrar a lista de perguntas, mais acima. Sem posições nem classificação.
      </p>

      <div className="max-w-full overflow-x-auto border-neutral-12 border-t-2">
        <table className="type-narrow w-full border-collapse text-left">
          <caption className="sr-only">
            Resumo de perguntas ao Governo por entidade, ordenável por coluna
          </caption>
          <thead>
            <tr className="border-neutral-12 border-b-2 text-sm">
              {COLUMNS.map((col) => {
                const isActive = sortField === col.field;
                const ariaSort = isActive
                  ? sortDirection === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : 'none';
                return (
                  <th
                    key={col.field}
                    scope="col"
                    aria-sort={ariaSort}
                    className={
                      col.align === 'right'
                        ? 'py-1 pl-3 text-right font-semibold'
                        : 'py-1 pr-3 text-left font-semibold'
                    }
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(col.field)}
                      className={`inline-flex min-h-11 items-center gap-1 whitespace-nowrap hover:underline ${
                        col.align === 'right' ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <span>{col.label}</span>
                      {isActive &&
                        (sortDirection === 'asc' ? (
                          <ArrowUp className="size-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="size-3.5 shrink-0" aria-hidden="true" />
                        ))}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => {
              const isSelected = selectedEntity === row.entityName;
              return (
                <tr
                  key={row.entityName}
                  className="border-neutral-5 border-b hover:bg-yellow hover:text-ink"
                >
                  <th scope="row" className="py-2 pr-3 text-left font-semibold">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelectEntity(isSelected ? null : row.entityName)}
                      className="min-h-11 text-left underline decoration-1 underline-offset-4 hover:decoration-2"
                    >
                      {row.entityName}
                    </button>
                  </th>
                  <td className="py-2 pl-3 text-right tabular-nums">{row.sent}</td>
                  <td className="py-2 pl-3 text-right tabular-nums">{row.answered}</td>
                  <td className="py-2 pl-3 text-right tabular-nums">{row.overdue}</td>
                  <td className="py-2 pl-3 text-right tabular-nums">
                    {formatDays(row.medianAnswerDays)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {unattributedEntityCount > 0 && (
        <p className="mt-2 text-neutral-10 text-sm">
          Nota: {unattributedEntityCount}{' '}
          {unattributedEntityCount === 1
            ? 'destinatário não tem nome de entidade'
            : 'destinatários não têm nome de entidade'}{' '}
          na fonte oficial e por isso não aparece nesta tabela, mas entra nos totais gerais.
        </p>
      )}
    </div>
  );
}

export default MinistrySummaryTable;
