import { isStaticPagePath, isThemeId, type StaticPagePath } from './previews.js';

/** A page whose preview has its own title, sentence and image. */
export type ShareRoute =
  | { kind: 'static'; path: StaticPagePath }
  | {
      kind: 'vote' | 'initiative' | 'deputy' | 'party' | 'diploma' | 'petition' | 'theme';
      id: string;
    };

/**
 * What an identifier in a path may be: the Parliament's numbers, the database's
 * uuids and party acronyms all fit. Anything else never reaches the database.
 */
const ID = '[A-Za-z0-9_-]{1,64}';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

const DETAIL_ROUTES: Array<{ kind: Exclude<ShareRoute['kind'], 'static'>; pattern: RegExp }> = [
  { kind: 'vote', pattern: new RegExp(`^/votacoes/(${ID})$`) },
  { kind: 'initiative', pattern: new RegExp(`^/initiatives/(${ID})/details$`) },
  { kind: 'deputy', pattern: new RegExp(`^/deputado/(${ID})$`) },
  { kind: 'party', pattern: new RegExp(`^/partidos/(${ID})$`) },
  { kind: 'diploma', pattern: new RegExp(`^/diplomas/(${ID})$`) },
  { kind: 'petition', pattern: new RegExp(`^/peticoes/(${ID})$`) },
  { kind: 'theme', pattern: new RegExp(`^/temas/(${ID})$`) },
];

/** Leading slash, no trailing slash, no query: the path as the app's router sees it. */
export function normalizePath(raw: string | null | undefined): string {
  const withoutQuery = (raw ?? '').split(/[?#]/)[0].trim();
  const path = `/${withoutQuery}`.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  return path || '/';
}

/** The route of a path, or null when the page has no preview of its own. */
export function matchShareRoute(rawPath: string | null | undefined): ShareRoute | null {
  const path = normalizePath(rawPath);
  if (isStaticPagePath(path)) return { kind: 'static', path };

  for (const { kind, pattern } of DETAIL_ROUTES) {
    const match = pattern.exec(path);
    if (!match) continue;
    // A deputy's address holds the database's uuid, and nothing else is looked up.
    if (kind === 'deputy' && !isUuid(match[1])) return null;
    if (kind === 'theme' && !isThemeId(match[1])) return null;
    return { kind, id: match[1] };
  }
  return null;
}
