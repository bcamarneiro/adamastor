import { Menu, Search, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { type FeatureFlags, useFeatureFlags } from '../store/useFeatureFlags';
import DebaixoDolhoLogo from './ui/Icons/DebaixoDolhoLogo';

interface NavItem {
  path: string;
  label: string;
  /** Pages of this section that live under another address. */
  also?: string[];
  featureFlag?: keyof FeatureFlags;
}

const allNavItems: NavItem[] = [
  { path: '/lista', label: 'Deputados', also: ['/deputado'] },
  { path: '/report-card', label: 'O teu círculo', also: ['/distritos', '/distrito'] },
  { path: '/partidos', label: 'Partidos' },
  { path: '/votacoes', label: 'Votações', also: ['/como-votavas'] },
  { path: '/temas', label: 'Temas' },
  { path: '/agenda', label: 'Agenda' },
  { path: '/initiatives', label: 'Iniciativas' },
  { path: '/diplomas', label: 'Diplomas' },
  { path: '/perguntas', label: 'Perguntas' },
  { path: '/peticoes', label: 'Petições' },
  { path: '/about', label: 'Sobre' },
];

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
  const { flags } = useFeatureFlags();
  const menuOpen = open === 'menu';
  const searchOpen = open === 'search';

  const isActive = ({ path, also = [] }: NavItem) =>
    [path, ...also].some(
      (base) => location.pathname === base || location.pathname.startsWith(`${base}/`)
    );
  // «page» is only for the link to this very page; inside a section it is «true».
  const ariaCurrent = (item: NavItem) => {
    if (location.pathname === item.path) return 'page';
    return isActive(item) ? 'true' : undefined;
  };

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

  const navItems = useMemo(
    () => allNavItems.filter((item) => !item.featureFlag || flags[item.featureFlag]),
    [flags]
  );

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
                {navItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={ariaCurrent(item)}
                    className={cn(
                      'type-narrow flex items-center px-2.5 font-semibold @5xl:px-3.5',
                      isActive(item) ? 'bg-ink text-yellow' : 'hover:bg-yellow-deep'
                    )}
                  >
                    {item.label}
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
          <nav aria-label="Principal" className="flex flex-col px-4 pt-2 pb-8">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setOpen(null)}
                aria-current={ariaCurrent(item)}
                className={cn(
                  '-mx-4 border-ink border-t px-4 py-3 font-bold text-2xl tracking-tight',
                  isActive(item) && 'bg-ink text-yellow'
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
};

export default MainNav;
