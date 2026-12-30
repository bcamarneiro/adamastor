import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { formatDate } from '@/utils/dateUtils';

export interface TimelineEntry {
  key: string;
  /** A step the record does not date is shown as "sem data", never given one. */
  date: string | null;
  /** Under the date: how long after the step before. */
  dateNote?: ReactNode;
  title: ReactNode;
  /** The page being read is this step. */
  current?: boolean;
  children?: ReactNode;
}

interface TimelineProps {
  entries: TimelineEntry[];
  className?: string;
  'data-testid'?: string;
  'aria-label'?: string;
}

/**
 * The one dated list of the site: the path of a proposal, the steps of a
 * decree and the steps of a petition are all drawn by it.
 */
export function Timeline({ entries, className, ...rest }: TimelineProps) {
  return (
    <ol className={className} {...rest}>
      {entries.map((entry) => (
        <li
          key={entry.key}
          aria-current={entry.current ? 'step' : undefined}
          className={cn(
            'grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[9rem_minmax(0,1fr)]',
            entry.current && 'border-l-4 border-l-neutral-12 pl-3'
          )}
        >
          <div className="type-narrow text-neutral-10 text-sm">
            <p className="font-bold text-neutral-12">
              {entry.date ? formatDate(entry.date) : 'sem data'}
            </p>
            {entry.dateNote && <p>{entry.dateNote}</p>}
          </div>
          <div className="min-w-0 break-words">
            <p className="font-semibold">{entry.title}</p>
            {entry.children}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default Timeline;
