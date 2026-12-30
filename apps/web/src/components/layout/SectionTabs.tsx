import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { currentFor, findSection, isOnPage, tabsOf } from './siteMap';

/**
 * The pages of the section the reader is in, under the cover. Plain links, chosen from the
 * address: a list page and the page of one of its items show the same tabs.
 */
export function SectionTabs() {
  const { pathname } = useLocation();
  const section = findSection(pathname);
  const tabs = section ? tabsOf(section) : [];
  // A page of the section that is not one of its tabs, such as a tool, stands alone.
  if (!section || !tabs.some((page) => isOnPage(pathname, page))) return null;

  return (
    <nav aria-label={`Páginas de «${section.label}»`} data-testid="section-tabs">
      <div className="page-width">
        <ul className="type-narrow flex flex-wrap border-neutral-12 border-b-2 pt-2">
          {tabs.map((page) => {
            const isInside = isOnPage(pathname, page);
            return (
              <li key={page.path} className="min-w-0">
                <Link
                  to={page.path}
                  aria-current={currentFor(pathname, page.path, isInside)}
                  className={cn(
                    'flex min-h-11 items-center px-3 font-semibold [overflow-wrap:anywhere] md:px-4',
                    isInside ? 'bg-neutral-12 text-neutral-1' : 'hover:bg-yellow hover:text-ink'
                  )}
                >
                  {page.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

export default SectionTabs;
