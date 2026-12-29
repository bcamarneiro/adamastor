import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface ErrorStateProps {
  title?: string;
  message?: ReactNode;
  onRetry?: () => void;
  action?: ReactNode;
  className?: string;
}

/** What failed, and what the reader can do about it. */
export function ErrorState({
  title = 'Não foi possível carregar esta página',
  message = 'Tenta outra vez dentro de uns minutos.',
  onRetry,
  action,
  className,
}: ErrorStateProps) {
  return (
    <div role="alert" className={cn('border-neutral-12 border-t-2 py-6', className)}>
      <h2 className="text-xl md:text-2xl">{title}</h2>
      <p className="mt-1 max-w-[65ch]">{message}</p>
      {(onRetry || action) && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {onRetry && (
            <button type="button" onClick={onRetry} className="btn">
              Tentar novamente
            </button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}

export default ErrorState;
