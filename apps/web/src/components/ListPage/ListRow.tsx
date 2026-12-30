import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { findThemeInfo, themePath } from '@/services/themes/themes';

interface ListRowProps {
  title: ReactNode;
  /** The page of this one item. Left out when the site has none. */
  to?: string;
  /** `h2` on a page that is one list, `h3` when the list sits under a section title. */
  level?: 'h2' | 'h3';
  /** Day it happened or entered. */
  date?: ReactNode;
  /** Type and number, as the official source names it. */
  kind?: ReactNode;
  /** State or result. */
  state?: ReactNode;
  /** Theme ids. Nothing is written while the item has no theme on record. */
  themes?: readonly string[];
  /** Other facts and links of the row. */
  children?: ReactNode;
  /** A block at the right on a wide screen, such as how each party voted. */
  aside?: ReactNode;
  className?: string;
  'data-testid'?: string;
}

/**
 * One row of a list, the same on every list page: the title, linking to the page of that
 * item; then the date, the type and number and the state or result, in that order; then
 * the themes; then whatever else that list knows.
 */
export function ListRow({
  title,
  to,
  level: Heading = 'h2',
  date,
  kind,
  state,
  themes,
  children,
  aside,
  className,
  'data-testid': testId,
}: ListRowProps) {
  const facts = [
    { key: 'date', value: date },
    { key: 'kind', value: kind },
    { key: 'state', value: state },
  ].filter((fact) => fact.value !== null && fact.value !== undefined && fact.value !== false);
  const known = (themes ?? []).flatMap((id) => {
    const info = findThemeInfo(id);
    return info ? [info] : [];
  });

  return (
    <article
      data-testid={testId}
      className={cn(
        'grid gap-x-8 gap-y-3 border-neutral-12 border-t-2 py-5',
        aside && 'md:grid-cols-[1fr_20rem]',
        className
      )}
    >
      <div className="min-w-0">
        <Heading tabIndex={-1} className="max-w-[60ch] break-words text-lg leading-snug">
          {to ? (
            <Link to={to} className="link">
              {title}
            </Link>
          ) : (
            title
          )}
        </Heading>
        {facts.length > 0 && (
          <p data-testid="row-facts" className="mt-1 text-sm">
            {facts.map((fact, index) => (
              <Fragment key={fact.key}>
                {index > 0 && <span aria-hidden="true"> · </span>}
                <span data-fact={fact.key}>{fact.value}</span>
              </Fragment>
            ))}
          </p>
        )}
        {known.length > 0 && (
          <p data-testid="row-themes" className="mt-1 text-sm">
            {known.length === 1 ? 'Tema: ' : 'Temas: '}
            {known.map((theme, index) => (
              <Fragment key={theme.id}>
                {index > 0 && ', '}
                <Link to={themePath(theme.id)} className="link">
                  {theme.name}
                </Link>
              </Fragment>
            ))}
          </p>
        )}
        {children}
      </div>
      {aside}
    </article>
  );
}
