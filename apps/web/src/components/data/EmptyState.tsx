import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Nothing to list, and why. */
export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('border-neutral-12 border-t-2 py-6', className)}>
      <h2 className="text-xl">{title}</h2>
      {description && <p className="mt-1 max-w-[65ch]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export default EmptyState;
