import { Menu, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { type FeatureFlags, useFeatureFlags } from '../store/useFeatureFlags';
import { GlobalSearch } from './Search';
import DebaixoDolhoLogo from './ui/Icons/DebaixoDolhoLogo';

interface NavItem {
  path: string;
  label: string;
  /** Pages of this section that live under another address. */
  also?: string[];
  featureFlag?: keyof FeatureFlags;
}

const allNavItems: NavItem[] = [
  {
    path: '/report-card',
    label: 'Deputados',
    also: ['/distritos', '/distrito', '/deputado'],
  },
  { path: '/parliament', label: 'Parlamento' },
  { path: '/partidos', label: 'Partidos' },
  { path: '/votacoes', label: 'Votações' },
  { path: '/lista', label: 'Lista' },
  { path: '/initiatives', label: 'Iniciativas' },
  { path: '/about', label: 'Sobre' },
];

const MainNav = () => {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { flags } = useFeatureFlags();

  const isActive = ({ path, also = [] }: NavItem) =>
    [path, ...also].some(
      (base) => location.pathname === base || location.pathname.startsWith(`${base}/`)
    );
  // «page» is only for the link to this very page; inside a section it is «true».
  const ariaCurrent = (item: NavItem) => {
    if (location.pathname === item.path) return 'page';
    return isActive(item) ? 'true' : undefined;
  };

  // Close mobile menu on route change
  // biome-ignore lint/correctness/useExhaustiveDependencies: location.pathname is the trigger; the effect must re-run on navigation
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Handle Escape key to close mobile menu
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  // Filter nav items based on feature flags
  const navItems = useMemo(() => {
    return allNavItems.filter((item) => {
      if (!item.featureFlag) return true;
      return flags[item.featureFlag];
    });
  }, [flags]);

  return (
    <header className="sticky top-0 z-40 bg-yellow text-ink">
      <div className="page-width flex h-(--header-height) items-stretch justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 font-bold text-lg tracking-tight">
          <DebaixoDolhoLogo size="md" decorative />
          Debaixo d'olho
        </Link>

        <div className="hidden items-stretch gap-2 md:flex">
          {/* The active page is a thumb-index tab: black, cut into the yellow. */}
          <nav className="flex items-stretch">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                aria-current={ariaCurrent(item)}
                className={cn(
                  'type-narrow flex items-center px-2.5 font-semibold lg:px-3.5',
                  isActive(item) ? 'bg-ink text-yellow' : 'hover:bg-yellow-deep'
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center">
            {searchOpen ? (
              <GlobalSearch className="w-56 lg:w-64" onClose={() => setSearchOpen(false)} />
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="grid h-full w-11 place-items-center hover:bg-yellow-deep"
                aria-label="Pesquisar"
                data-testid="search-toggle"
              >
                <Search className="size-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          className="-mr-2.5 grid w-11 place-items-center md:hidden"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
        >
          {mobileMenuOpen ? (
            <X className="size-6" aria-hidden="true" />
          ) : (
            <Menu className="size-6" aria-hidden="true" />
          )}
        </button>
      </div>

      <div
        id="mobile-navigation"
        className={cn(
          'fixed inset-x-0 top-(--header-height) bottom-0 overflow-y-auto bg-yellow md:hidden',
          !mobileMenuOpen && 'hidden'
        )}
      >
        {mobileMenuOpen && (
          <div className="px-4 pt-2 pb-8">
            <GlobalSearch className="mb-4" onClose={() => setMobileMenuOpen(false)} />
            <nav className="flex flex-col">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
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
      </div>
    </header>
  );
};

export default MainNav;
