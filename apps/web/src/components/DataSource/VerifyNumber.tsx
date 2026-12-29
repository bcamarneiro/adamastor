import { ExternalLink } from 'lucide-react';
import { formatDateWithAge } from '@/services/dataStatus/dataStatus';

export interface VerifyNumberProps {
  /** Human-readable name of the official source. */
  sourceLabel: string;
  /** Direct link to the official record or open-data page. */
  sourceUrl: string;
  /** Exact scope of what the number counts (e.g. legislature, subset). */
  scope: string;
  /** ISO timestamp of the underlying data, or null/undefined when unknown. */
  dataDate?: string | null;
  /** Optional custom trigger wording. */
  label?: string;
}

/**
 * Reusable "Como verificar este número" disclosure: links to the official source,
 * states the scope of the count, and shows the data timestamp (or "sem dados").
 */
export function VerifyNumber({
  sourceLabel,
  sourceUrl,
  scope,
  dataDate,
  label = 'Como verificar este número',
}: VerifyNumberProps) {
  return (
    <details className="mt-2 text-sm">
      <summary className="link inline-flex min-h-11 cursor-pointer list-none items-center font-semibold text-neutral-12 [&::-webkit-details-marker]:hidden">
        {label}
      </summary>
      <dl className="mt-1 space-y-1 border-2 border-neutral-12 bg-neutral-2 p-3 text-sm">
        <div>
          <dt className="inline font-semibold">Fonte oficial: </dt>
          <dd className="inline">
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="link break-words"
            >
              {sourceLabel}
              <ExternalLink className="ml-1 inline size-3.5 align-[-0.1em]" aria-hidden="true" />
              <span className="sr-only"> (abre noutro separador)</span>
            </a>
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">Âmbito: </dt>
          <dd className="inline">{scope}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">Data dos dados: </dt>
          <dd className="inline">{formatDateWithAge(dataDate)}</dd>
        </div>
      </dl>
    </details>
  );
}
