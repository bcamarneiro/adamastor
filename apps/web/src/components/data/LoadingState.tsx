import { cn } from '@/lib/utils';

interface LoadingStateProps {
  /** How many listing rows to hold the space for. */
  count?: number;
  className?: string;
}

/** Empty listing rows, so the page keeps its size while the data arrives. */
export function LoadingState({ count = 8, className }: LoadingStateProps) {
  return (
    <div className={cn('border-neutral-12 border-t-2', className)}>
      <p className="py-3 text-neutral-10 text-sm">A carregar…</p>
      {Array.from({ length: count }, (_, row) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: the rows are identical and never move
          key={row}
          aria-hidden="true"
          className="flex min-h-11 animate-pulse items-center justify-between gap-8"
        >
          <span className="h-3 bg-neutral-4" style={{ width: `${30 + ((row * 17) % 25)}%` }} />
          <span className="h-3 w-12 bg-neutral-4" />
        </div>
      ))}
    </div>
  );
}

export default LoadingState;
