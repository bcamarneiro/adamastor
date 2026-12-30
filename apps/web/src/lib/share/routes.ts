import { isStaticPagePath, isThemeId, type StaticPagePath } from './previews.js';

/** A page whose preview has its own title, sentence and summary. */
export type ShareRoute =
  | { kind: 'home' }
  | { kind: 'static'; path: StaticPagePath }
  | {
      kind:
        | 'vote'
        | 'initiative'
        | 'deputy'
        | 'party'
        | 'district'
        | 'diploma'
        | 'petition'
        | 'theme';
      id: string;
    }
  | { kind: 'week'; id: string; week?: string };

/**
 * What an identifier in a path may be: the Parliament's numbers, the database's
 * uuids, district slugs and party acronyms all fit. Anything else never reaches the database.
 */
const ID = '[A-Za-z0-9_-]{1,64}';
const ID_RE = new RegExp(`^${ID}$`);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidSegmentId(value: string): boolean {
  return ID_RE.test(value);
}

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

const DETAIL_ROUTES: Array<{
  kind: Exclude<ShareRoute['kind'], 'static' | 'home'>;
  pattern: RegExp;
}> = [
  { kind: 'vote', pattern: new RegExp(`^/votacoes/(${ID})$`) },
  { kind: 'initiative', pattern: new RegExp(`^/initiatives/(${ID})/details$`) },
  { kind: 'deputy', pattern: new RegExp(`^/deputado/(${ID})$`) },
  { kind: 'party', pattern: new RegExp(`^/partidos/(${ID})$`) },
  { kind: 'district', pattern: new RegExp(`^/distrito/(${ID})$`) },
  { kind: 'week', pattern: new RegExp(`^/semana/(${ID})$`) },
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

/** The route of a path, or null when the page does not exist as a public route. */
export function matchShareRoute(rawPath: string | null | undefined): ShareRoute | null {
  if (rawPath === null || rawPath === undefined || rawPath.trim() === '') return null;
  const path = normalizePath(rawPath);
  if (path === '/') return { kind: 'home' };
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
