import { ExternalLink } from 'lucide-react';

interface DataSourceBadgeProps {
  /** Where the figure comes from, in words. */
  label: string;
  sourceUrl?: string | null;
}

/** The source of a figure, next to it. A link when there is a page to open. */
export function DataSourceBadge({ label, sourceUrl }: DataSourceBadgeProps) {
  if (!sourceUrl) return <p className="text-neutral-10 text-sm">{label}</p>;

  return (
    <p className="text-neutral-10 text-sm">
      <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="link">
        {label}
        <ExternalLink className="ml-1 inline size-3.5 align-[-0.1em]" aria-hidden="true" />
        <span className="sr-only"> (abre noutro separador)</span>
      </a>
    </p>
  );
}
