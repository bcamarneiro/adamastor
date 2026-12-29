import { cn } from '@/lib/utils';

interface PartyMarkProps {
  acronym: string | null | undefined;
  color: string | null | undefined;
  className?: string;
}

/** A party, named: its acronym, with a small sample of its colour. */
export function PartyMark({ acronym, color, className }: PartyMarkProps) {
  if (!acronym) return null;

  return (
    <span className={cn('inline-flex items-baseline gap-1.5 whitespace-nowrap', className)}>
      <span
        aria-hidden="true"
        data-testid="party-swatch"
        className="inline-block size-[0.62em] shrink-0 outline outline-1 outline-current/40 -outline-offset-1"
        style={{ backgroundColor: color ?? 'var(--color-neutral-8)' }}
      />
      <span>{acronym}</span>
    </span>
  );
}
