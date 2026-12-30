import { Menu, Search, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  currentFor,
  findSection,
  isOnPage,
  PROJECT_PAGES,
  pagesUnder,
  SECTIONS,
} from './layout/siteMap';
import DebaixoDolhoLogo from './ui/Icons/DebaixoDolhoLogo';

/** The search and its data only load when somebody opens it. */
const GlobalSearch = lazy(() =>
  import('./Search/GlobalSearch').then((m) => ({ default: m.GlobalSearch }))
);

const MainNav = () => {
  const location = useLocation();
  const [open, setOpen] = useState<'menu' | 'search' | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const menuOpen = open === 'menu';
  const searchOpen = open === 'search';

  const { pathname } = location;
  const currentSection = findSection(pathname);

  // biome-ignore lint/correctness/useExhaustiveDependencies: location.pathname is the trigger; the effect must re-run on navigation
  useEffect(() => {
    setOpen(null);
  }, [location.pathname]);

  // The menu covers the page, so while it is open the page neither scrolls nor takes the focus.
  useEffect(() => {
    if (!menuOpen) return;
    const covered = document.querySelectorAll<HTMLElement>('main, footer, [data-under-menu]');
    document.body.style.overflow = 'hidden';
    for (const element of covered) element.inert = true;
    // A wider window shows the full navigation and has no button left to close this with.
    const closeWhenWide = () => {
      if (menuButton.current?.offsetParent === null) setOpen(null);
    };
    window.addEventListener('resize', closeWhenWide);
    return () => {
      document.body.style.overflow = '';
      for (const element of covered) element.inert = false;
      window.removeEventListener('resize', closeWhenWide);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(null);
      (open === 'menu' ? menuButton : searchButton).current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <header ref={header} className="sticky top-0 z-40 bg-yellow text-ink">
      <div className="page-width">
        {/* The layout follows the room there is for the text, so large letters get the menu too. */}
        <div className="@container">
          <div className="flex h-(--header-height) items-stretch justify-between gap-4">
            <Link
              to="/"
              className="flex min-w-0 items-center gap-2 font-bold text-lg leading-none tracking-tight"
            >
              <DebaixoDolhoLogo size="md" decorative />
              Debaixo d'olho
            </Link>

            <div className="flex items-stretch gap-1">
              {/* The active page is a thumb-index tab: black, cut into the yellow. */}
              <nav aria-label="Principal" className="hidden items-stretch @3xl:flex">
                {SECTIONS.map((section) => (
                  <Link
                    key={section.id}
                    to={section.path}
                    aria-current={currentFor(pathname, section.path, section === currentSection)}
                    className={cn(
                      'type-narrow flex items-center whitespace-nowrap px-2.5 font-semibold @5xl:px-3.5',
                      section === currentSection ? 'bg-ink text-yellow' : 'hover:bg-yellow-deep'
                    )}
                  >
                    {section.label}
                  </Link>
                ))}
              </nav>

              <button
                ref={searchButton}
                type="button"
                onClick={() => setOpen(searchOpen ? null : 'search')}
                className="grid min-w-11 place-items-center hover:bg-yellow-deep"
                aria-label={searchOpen ? 'Fechar pesquisa' : 'Pesquisar'}
                aria-expanded={searchOpen}
                data-testid="search-toggle"
              >
                {searchOpen ? (
                  <X className="size-5" aria-hidden="true" />
                ) : (
                  <Search className="size-5" aria-hidden="true" />
                )}
              </button>

              <button
                ref={menuButton}
                type="button"
                className="-mr-2.5 grid min-w-11 place-items-center @3xl:hidden"
                onClick={() => setOpen(menuOpen ? null : 'menu')}
                aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? 'mobile-navigation' : undefined}
              >
                {menuOpen ? (
                  <X className="size-6" aria-hidden="true" />
                ) : (
                  <Menu className="size-6" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {searchOpen && (
        <div className="absolute inset-x-0 top-full border-ink border-b-2 bg-yellow">
          <div className="page-width pt-1 pb-4">
            <Suspense fallback={<div className="h-18" />}>
              <GlobalSearch onNavigate={() => setOpen(null)} />
            </Suspense>
          </div>
        </div>
      )}

      {menuOpen && (
        <div
          id="mobile-navigation"
          className="fixed inset-x-0 top-(--header-height) bottom-0 overflow-y-auto bg-yellow"
        >
          <nav aria-label="Principal" className="px-4 pt-2 pb-8">
            <ul>
              {SECTIONS.map((section) => (
                <li key={section.id} className="-mx-4 border-ink border-t">
                  <Link
                    to={section.path}
                    onClick={() => setOpen(null)}
                    aria-current={currentFor(pathname, section.path, section === currentSection)}
                    className={cn(
                      'block px-4 py-3 font-bold text-2xl tracking-tight',
                      section === currentSection && 'bg-ink text-yellow'
                    )}
                  >
                    {section.label}
                  </Link>
                  {pagesUnder(section).length > 0 && (
                    <ul className="type-narrow pb-2 pl-8">
                      {pagesUnder(section).map((page) => (
                        <li key={page.path}>
                          <Link
                            to={page.path}
                            onClick={() => setOpen(null)}
                            aria-current={currentFor(pathname, page.path, isOnPage(pathname, page))}
                            className={cn(
                              'flex min-h-11 items-center pr-4 font-semibold text-lg',
                              isOnPage(pathname, page) &&
                                'underline decoration-2 underline-offset-4'
                            )}
                          >
                            {page.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
            <ul className="type-narrow -mx-4 border-ink border-t px-4 pt-2">
              {PROJECT_PAGES.filter((page) => page.menu).map((page) => (
                <li key={page.path}>
                  <Link
                    to={page.path}
                    onClick={() => setOpen(null)}
                    aria-current={pathname === page.path ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 items-center font-semibold text-lg',
                      pathname === page.path && 'underline decoration-2 underline-offset-4'
                    )}
                  >
                    {page.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}
    </header>
  );
};

export default MainNav;
