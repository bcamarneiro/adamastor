import { CURRENT_LEGISLATURE_LABEL } from 'shared';

/** Says which legislature the figures are about. */
export function LegislatureBadge({ className }: { className?: string }) {
  return <span className={className}>{CURRENT_LEGISLATURE_LABEL}</span>;
}
