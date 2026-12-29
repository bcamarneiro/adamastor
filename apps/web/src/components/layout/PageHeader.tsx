import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface Breadcrumb {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  breadcrumbs?: Breadcrumb[];
  /** Buttons and links that act on the page. */
  actions?: ReactNode;
  /** A short fact that qualifies the title, such as the legislature. */
  aside?: ReactNode;
  className?: string;
}

/** The yellow cover. It continues the navigation bar, and the white pages start below it. */
export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  aside,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('bg-yellow pt-8 pb-7 text-ink md:pt-12 md:pb-9', className)}>
      <div className="page-width flex flex-col gap-3">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Navegação estrutural" className="flex flex-wrap gap-x-2 text-sm">
            {breadcrumbs.map((crumb, index) => (
              <span key={crumb.label} className="flex gap-x-2">
                {index > 0 && <span aria-hidden="true">/</span>}
                {crumb.href ? (
                  <a href={crumb.href} className="link">
                    {crumb.label}
                  </a>
                ) : (
                  <span>{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}

        <div className="flex flex-col gap-x-8 gap-y-4 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h1 className="type-wide text-4xl md:text-6xl">{title}</h1>
              {aside}
            </div>
            {description && <p className="max-w-[62ch] text-lg leading-snug">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
        </div>
      </div>
    </header>
  );
}

export default PageHeader;
