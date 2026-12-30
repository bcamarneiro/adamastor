/**
 * The sections of the site and the pages of each one. The menu, the section tabs, the
 * footer and the directory of the landing page all read this file: a page is listed here
 * once and nowhere else.
 */

export interface SitePage {
  path: string;
  /** The name of the page, the same wherever it is linked. */
  label: string;
  /** Other addresses that belong to this page, such as the page of one item of its list. */
  also?: string[];
  /** False for a page of the section that is not one of its tabs. */
  tab?: false;
}

export interface SiteSection {
  id: string;
  label: string;
  /** Where the menu entry leads. */
  path: string;
  /** What the reader finds in the section, in one sentence. */
  description: string;
  pages: SitePage[];
}

export const COMO_VOTAVAS_PATH = '/como-votavas';

/** In the order of the menu. */
export const SECTIONS: SiteSection[] = [
  {
    id: 'circulo',
    label: 'O teu círculo',
    path: '/report-card',
    description: 'Os deputados eleitos pelo sítio onde votas, e os de qualquer outro círculo.',
    pages: [
      { path: '/report-card', label: 'O teu círculo' },
      { path: '/semana', label: 'A tua semana' },
      { path: '/distritos', label: 'Todos os círculos', also: ['/distrito'] },
    ],
  },
  {
    id: 'propostas',
    label: 'Propostas',
    path: '/initiatives',
    description:
      'O que é proposto e o que lhe acontece: a iniciativa, a votação por grupo parlamentar e a lei publicada.',
    pages: [
      { path: '/initiatives', label: 'Iniciativas' },
      { path: '/votacoes', label: 'Votações' },
      { path: '/diplomas', label: 'Leis e diplomas' },
      { path: '/peticoes', label: 'Petições' },
      { path: COMO_VOTAVAS_PATH, label: 'E tu, como votavas?', tab: false },
    ],
  },
  {
    id: 'deputados',
    label: 'Deputados',
    path: '/lista',
    description:
      'Todos os deputados em funções, por ordem alfabética, com as presenças em plenário e as iniciativas de cada um.',
    pages: [
      { path: '/lista', label: 'Lista', also: ['/deputado'] },
      { path: '/partidos', label: 'Partidos' },
      { path: '/perguntas', label: 'Perguntas ao Governo' },
      { path: '/parliament', label: 'Parlamento', tab: false },
    ],
  },
  {
    id: 'temas',
    label: 'Temas',
    path: '/temas',
    description: 'O que o Parlamento tem feito sobre cada assunto, da habitação à saúde.',
    pages: [{ path: '/temas', label: 'Temas' }],
  },
  {
    id: 'agenda',
    label: 'Agenda',
    path: '/agenda',
    description: 'As reuniões marcadas no plenário e nas comissões.',
    pages: [{ path: '/agenda', label: 'Agenda' }],
  },
];

export const REPOSITORY_URL = 'https://github.com/bcamarneiro/debaixo-dolho';

export interface ProjectPage {
  /** A route of this site, or the full address of another one. */
  path: string;
  label: string;
  /** True for the pages the small-screen menu also offers. */
  menu?: true;
}

/** The other site by the same author: what each tax is, what it costs and where the law says so. */
export const TAXES_SITE = { path: 'https://camarneiro.com/impostos/', label: 'Os teus impostos' };

/** The pages about the site itself. They live in the footer. */
export const PROJECT_PAGES: ProjectPage[] = [
  { path: '/missao', label: 'A nossa missão' },
  { path: '/about', label: 'Sobre', menu: true },
  { path: '/metodologia', label: 'Metodologia', menu: true },
  { path: '/dados', label: 'Estado dos dados', menu: true },
  { path: '/jornalistas', label: 'Para jornalistas' },
  { path: '/contribuir', label: 'Contribuir' },
  { path: '/privacidade', label: 'Privacidade' },
  { path: REPOSITORY_URL, label: 'Código fonte (GitHub)' },
  { ...TAXES_SITE, label: `${TAXES_SITE.label} (do mesmo autor)` },
];

const isUnder = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

export const isOnPage = (pathname: string, page: SitePage) =>
  [page.path, ...(page.also ?? [])].some((base) => isUnder(pathname, base));

/** The section an address belongs to, if any. */
export function findSection(pathname: string): SiteSection | undefined {
  return SECTIONS.find((section) => section.pages.some((page) => isOnPage(pathname, page)));
}

/** The tabs of a section. A section with a single page has none. */
export function tabsOf(section: SiteSection): SitePage[] {
  const tabs = section.pages.filter((page) => page.tab !== false);
  return tabs.length > 1 ? tabs : [];
}

/** The pages to list under the name of a section: all but the one the name already links. */
export function pagesUnder(section: SiteSection): SitePage[] {
  return section.pages.filter((page) => page.label !== section.label);
}

/** The name of the page at this exact address. */
export function pageLabel(path: string): string {
  for (const section of SECTIONS) {
    const page = section.pages.find((candidate) => candidate.path === path);
    if (page) return page.label;
  }
  throw new Error(`No page at ${path} in the site map`);
}

/**
 * «page» is only for the link to this very page; on another page of the same section or
 * list it is «true».
 */
export function currentFor(
  pathname: string,
  path: string,
  isInside: boolean
): 'page' | 'true' | undefined {
  if (pathname === path) return 'page';
  return isInside ? 'true' : undefined;
}
