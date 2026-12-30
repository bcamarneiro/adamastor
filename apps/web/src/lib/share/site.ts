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

/** The title as it goes in `<title>`: the page's own, then the site's name. */
export function fullTitle(title?: string | null): string {
  return title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE;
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
