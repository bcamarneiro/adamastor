/**
 * What every page says about the site in its head.
 *
 * This folder is read by the browser (the SEO component and the pages) and by the
 * Vercel functions in `api/`. Node loads those functions as plain ES modules, so the
 * files here import each other with a relative path ending in `.js`, and import
 * nothing from the rest of the app.
 */

export const BASE_URL = 'https://debaixodolho.pt';
export const SITE_NAME = "Debaixo d'olho";
export const DEFAULT_TITLE = `${SITE_NAME} | Acompanha os teus deputados`;
export const DEFAULT_DESCRIPTION =
  'Presenças, votações e iniciativas dos deputados, com dados oficiais do Parlamento.';
export const DEFAULT_OG_IMAGE = '/og-image.png';
export const SOURCE_NAME = 'Assembleia da República';
export const CURRENT_LEGISLATURE_LABEL = 'XVII Legislatura';
/** Target maximum length for the page-specific portion of `<title>` before the site name. */
export const TITLE_MAX = 60;

/** Cuts at a word boundary, with an ellipsis, so a long text stays within `max` characters. */
export function truncate(value: string, max: number): string {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const boundary = clean[max - 1] === ' ' ? max - 1 : cut.lastIndexOf(' ');
  const prefix = boundary > max * 0.4 ? clean.slice(0, boundary) : cut;
  return `${prefix.replace(/[\s,;:.—-]+$/, '')}…`;
}

/** The title as it goes in `<title>`: the page's own (shortened at a word), then the site's name. */
export function fullTitle(title?: string | null): string {
  const clean = title ? truncate(title, TITLE_MAX) : '';
  return clean ? `${clean} | ${SITE_NAME}` : DEFAULT_TITLE;
}

/** Who publishes the site, as structured data for the home page. */
export function organizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: BASE_URL,
    logo: `${BASE_URL}/debaixo-dolho-logo.svg`,
    description: 'Plataforma independente de monitorização do trabalho dos deputados portugueses',
    sameAs: [],
  };
}
