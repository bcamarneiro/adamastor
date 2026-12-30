import { cn } from '@/lib/utils';

/** A filter that is on or off. */
export function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'type-narrow min-h-11 border-2 border-neutral-12 px-3 text-left font-semibold',
        active ? 'bg-neutral-12 text-neutral-1' : 'hover:bg-yellow hover:text-ink'
      )}
    >
      {children}
    </button>
  );
}
