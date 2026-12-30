import type { SharePreview } from './previews.js';
import { BASE_URL, fullTitle, SITE_NAME } from './site.js';

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Safe inside an element and inside a quoted attribute. Control characters become spaces. */
export function escapeHtml(value: string): string {
  return (
    value
      // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what is removed
      .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ')
      .replace(/[&<>"']/g, (char) => ENTITIES[char])
  );
}

/** Cuts at a word, with an ellipsis, so a long title does not fill the preview. */
export function truncate(value: string, max: number): string {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.—-]+$/, '')}…`;
}

export const DESCRIPTION_MAX = 300;

/**
 * The head tags of one page. `imageOrigin` is where the image is fetched from: the
 * deployment that answered, so a preview deployment shows its own images. The
 * canonical address is always the public site's.
 */
export function buildHeadTags(preview: SharePreview, imageOrigin: string = BASE_URL): string {
  const title = escapeHtml(fullTitle(preview.title));
  const description = escapeHtml(truncate(preview.description, DESCRIPTION_MAX));
  const url = escapeHtml(`${BASE_URL}${preview.path === '/' ? '' : preview.path}`);
  const image = escapeHtml(`${imageOrigin}${preview.image}`);
  const altSource = preview.title
    ? `${preview.title}. ${preview.description}`
    : preview.description;
  const alt = escapeHtml(truncate(altSource, DESCRIPTION_MAX));

  // `data-rh` hands these tags to the SEO component (react-helmet) when the app
  // starts, so it replaces them instead of adding a second set.
  return [
    `<title>${title}</title>`,
    `<meta data-rh="true" name="description" content="${description}" />`,
    `<link data-rh="true" rel="canonical" href="${url}" />`,
    `<meta data-rh="true" property="og:title" content="${title}" />`,
    `<meta data-rh="true" property="og:description" content="${description}" />`,
    `<meta data-rh="true" property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />`,
    `<meta property="og:image:alt" content="${alt}" />`,
    `<meta data-rh="true" property="og:url" content="${url}" />`,
    `<meta data-rh="true" property="og:type" content="${preview.type}" />`,
    `<meta data-rh="true" property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta data-rh="true" property="og:locale" content="pt_PT" />`,
    `<meta data-rh="true" name="twitter:card" content="summary_large_image" />`,
    `<meta data-rh="true" name="twitter:title" content="${title}" />`,
    `<meta data-rh="true" name="twitter:description" content="${description}" />`,
    `<meta data-rh="true" name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${alt}" />`,
  ].join('\n    ');
}

const GENERIC_TITLE = /<title\b[^>]*>[\s\S]*?<\/title>/gi;
const GENERIC_META =
  /<meta\b[^>]*\b(?:name|property)\s*=\s*["'](?:title|description|og:[^"']*|twitter:[^"']*)["'][^>]*>/gi;
const GENERIC_CANONICAL = /<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>/gi;
const ROOT_DIV = /<div\s+id=["']root["']\s*>\s*<\/div>/i;

function replaceHeadTags(shell: string, insertedTags: string): string {
  const headEnd = shell.search(/<\/head\s*>/i);
  if (headEnd === -1) return shell;

  const head = shell
    .slice(0, headEnd)
    .replace(GENERIC_TITLE, '')
    .replace(GENERIC_META, '')
    .replace(GENERIC_CANONICAL, '')
    .replace(/\n\s*\n(\s*\n)+/g, '\n\n');

  return `${head.replace(/\s*$/, '')}\n    ${insertedTags}\n  ${shell.slice(headEnd)}`;
}

/**
 * The app's index.html with the head tags of one page in place of the generic ones.
 * Everything else, the root element and the scripts included, is left as it was, so
 * the app starts the same way for a person as for a crawler.
 */
export function injectHead(shell: string, preview: SharePreview, imageOrigin?: string): string {
  return replaceHeadTags(shell, buildHeadTags(preview, imageOrigin));
}

/**
 * Places a plain semantic HTML summary inside `<div id="root"></div>`.
 * Uses a callback replacer so `$` sequences in parliamentary text never corrupt output.
 */
export function injectRootHtml(shell: string, bodyHtml: string): string {
  if (!bodyHtml) return shell;
  return shell.replace(ROOT_DIV, () => `<div id="root">${bodyHtml}</div>`);
}

export interface PageInjection {
  preview: SharePreview;
  imageOrigin?: string;
  jsonLdHtml?: string;
  bodyHtml?: string;
}

/**
 * Produces the full HTML document for a known page: head tags, optional JSON-LD scripts,
 * and a semantic summary inside `<div id="root">` that React replaces on boot.
 */
export function injectPage(shell: string, injection: PageInjection): string {
  const headTags = [buildHeadTags(injection.preview, injection.imageOrigin), injection.jsonLdHtml]
    .filter(Boolean)
    .join('\n    ');
  const withHead = replaceHeadTags(shell, headTags);
  return injection.bodyHtml ? injectRootHtml(withHead, injection.bodyHtml) : withHead;
}

/** Produces the app shell for a 404 page: `noindex`, not-found title, and semantic summary. */
export function injectNotFound(shell: string, bodyHtml?: string): string {
  const title = escapeHtml(fullTitle('Página não encontrada'));
  const description = escapeHtml('A página que procuras não existe ou foi movida.');
  const tags = [
    `<title>${title}</title>`,
    `<meta data-rh="true" name="description" content="${description}" />`,
    '<meta data-rh="true" name="robots" content="noindex" />',
  ].join('\n    ');
  const withHead = replaceHeadTags(shell, tags);
  return bodyHtml ? injectRootHtml(withHead, bodyHtml) : withHead;
}
