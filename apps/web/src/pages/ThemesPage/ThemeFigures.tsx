import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import {
  COUNT_LABELS,
  COUNTED_KINDS,
  formatThemeCount,
  THEMES_OPEN_DATA_URL,
  type ThemeCounts,
} from '@/services/themes';

/** "30 de dezembro de 2026", or "sem dados". */
export function formatClassifiedAt(iso: string | null | undefined): string {
  if (!iso) return 'sem dados';
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? 'sem dados' : formatPortugueseDate(parsed);
}

/** What the counts cover, when they were computed and where they come from. */
export function ThemeScopeNote({ classifiedAt }: { classifiedAt: string | null | undefined }) {
  return (
    <>
      Âmbito: {CURRENT_LEGISLATURE_LABEL}. Temas calculados a {formatClassifiedAt(classifiedAt)}.
      Fonte:{' '}
      <a href={THEMES_OPEN_DATA_URL} target="_blank" rel="noopener noreferrer" className="link">
        parlamento.pt (Dados Abertos)
      </a>
      .
    </>
  );
}

/** The five counts of one theme. Each says what it counts; an unknown one says "sem dados". */
export function ThemeFigures({ counts, detailed }: { counts: ThemeCounts; detailed?: boolean }) {
  return (
    <dl
      className={
        detailed
          ? 'grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-5'
          : 'type-narrow grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-5'
      }
    >
      {COUNTED_KINDS.map((kind) => {
        const count = counts[kind];
        const label = COUNT_LABELS[kind];
        return (
          <div key={kind} className="flex min-w-0 flex-col-reverse justify-end">
            <dt className="text-neutral-10 text-sm [overflow-wrap:anywhere]">
              {detailed ? label.scope : count === 1 ? label.one : label.many}
            </dt>
            <dd
              data-testid={`theme-count-${kind}`}
              className={
                detailed
                  ? 'type-narrow font-bold text-3xl leading-none'
                  : 'font-bold text-lg leading-tight'
              }
            >
              {formatThemeCount(count)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
