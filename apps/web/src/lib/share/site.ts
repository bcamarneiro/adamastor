/**
 * What every page says about the site in its head.
 *
 * This folder is read by the browser (the SEO component and the pages) and by the
 * Vercel functions in `api/`. Node loads those functions as plain ES modules, so the
 * files here import each other with a relative path ending in `.js`, and import
 * nothing from the rest of the app.
 */

// TODO: Update to actual domain when acquired
export const BASE_URL = 'https://debaixo-dolho.vercel.app';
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
