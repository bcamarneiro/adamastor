import { isThemeId, THEME_TEXT } from '../share/previews.js';
import { isUuid } from '../share/routes.js';

export const MIN_SEARCH_LENGTH = 3;
export const MAX_SEARCH_LENGTH = 80;

export const OTHER_THEME_ID = 'outros';
export const OTHER_THEME_INFO = {
  name: 'Outros / sem tema atribuído',
  description:
    'Registos que não foram enviados a uma comissão ou ministério com tema atribuído e cujo título não tem nenhuma das palavras das listas.',
};

export type FeedRoute =
  | { kind: 'index' }
  | { kind: 'votes' }
  | { kind: 'theme'; themeId: string }
  | { kind: 'laws' }
  | { kind: 'vetoes' }
  | { kind: 'overdue_questions'; ministrySlug: string }
  | { kind: 'deputy_initiatives'; deputyId: string }
  | { kind: 'search'; query: string };

export type FeedRouteMatch =
  | { ok: true; route: FeedRoute }
  | { ok: false; status: 400 | 404; message: string };

const THEME_SYNTAX_RE = /^[a-z0-9-]{1,64}$/;
const MINISTRY_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/;

/** Produces a clean ASCII URL slug for a Government ministry / addressee name. */
export function ministrySlug(entityName: string): string {
  return entityName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Looks up the published theme text, including the catch-all `outros` bucket. */
export function getFeedThemeInfo(id: string): { name: string; description: string } | null {
  if (id === OTHER_THEME_ID) return OTHER_THEME_INFO;
  return isThemeId(id) ? THEME_TEXT[id] : null;
}

function hasControlChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/** Normalizes a feed pathname: leading slash, collapsed slashes, no trailing slash. */
export function normalizeFeedPath(raw: string | null | undefined): string {
  const withoutQuery = (raw ?? '').split(/[?#]/)[0].trim();
  const normalized = `/${withoutQuery}`.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  return normalized || '/';
}

function extractFeedPath(url: URL): string {
  if (url.pathname.startsWith('/feeds')) {
    return normalizeFeedPath(url.pathname);
  }
  const explicit = url.searchParams.get('path');
  return normalizeFeedPath(explicit);
}

/**
 * Matches an incoming HTTP request to a feed route or a plain-text 400/404 error.
 * Error messages never echo query input back.
 */
export function matchFeedRequest(request: Request): FeedRouteMatch {
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return { ok: false, status: 400, message: 'Endereço de pedido inválido.' };
  }

  const rawPath = extractFeedPath(url);
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    return { ok: false, status: 400, message: 'Endereço com codificação inválida.' };
  }

  if (hasControlChars(decodedPath)) {
    return { ok: false, status: 400, message: 'Endereço inválido.' };
  }

  if (decodedPath === '/feeds/index.json') {
    return { ok: true, route: { kind: 'index' } };
  }
  if (decodedPath === '/feeds/votacoes') {
    return { ok: true, route: { kind: 'votes' } };
  }
  if (decodedPath === '/feeds/leis') {
    return { ok: true, route: { kind: 'laws' } };
  }
  if (decodedPath === '/feeds/vetos') {
    return { ok: true, route: { kind: 'vetoes' } };
  }

  if (decodedPath === '/feeds/pesquisa') {
    const rawQuery = url.searchParams.get('q');
    if (rawQuery === null || hasControlChars(rawQuery)) {
      return {
        ok: false,
        status: 400,
        message: `O parâmetro q é obrigatório e deve ter entre ${MIN_SEARCH_LENGTH} e ${MAX_SEARCH_LENGTH} caracteres.`,
      };
    }
    const normalizedQuery = rawQuery.trim().replace(/\s+/g, ' ');
    if (normalizedQuery.length < MIN_SEARCH_LENGTH || normalizedQuery.length > MAX_SEARCH_LENGTH) {
      return {
        ok: false,
        status: 400,
        message: `O parâmetro q deve ter entre ${MIN_SEARCH_LENGTH} e ${MAX_SEARCH_LENGTH} caracteres.`,
      };
    }
    return { ok: true, route: { kind: 'search', query: normalizedQuery } };
  }

  const segments = decodedPath.split('/').filter(Boolean);
  if (segments[0] !== 'feeds') {
    return { ok: false, status: 404, message: 'Feed não encontrado. Consulta /feeds/index.json.' };
  }

  // /feeds/temas/:id
  if (segments[1] === 'temas') {
    if (segments.length !== 3) {
      return { ok: false, status: 400, message: 'Indica um tema: /feeds/temas/<id>.' };
    }
    const id = segments[2];
    if (!THEME_SYNTAX_RE.test(id)) {
      return { ok: false, status: 400, message: 'Identificador de tema inválido.' };
    }
    if (!getFeedThemeInfo(id)) {
      return {
        ok: false,
        status: 404,
        message: 'Tema não encontrado. Consulta /feeds/index.json.',
      };
    }
    return { ok: true, route: { kind: 'theme', themeId: id } };
  }

  // /feeds/perguntas/prazo-ultrapassado/:ministerio
  if (segments[1] === 'perguntas') {
    if (segments.length !== 4 || segments[2] !== 'prazo-ultrapassado') {
      return {
        ok: false,
        status: 404,
        message:
          'Feed não encontrado. Usa /feeds/perguntas/prazo-ultrapassado/<ministerio> ou consulta /feeds/index.json.',
      };
    }
    const slug = segments[3];
    if (!MINISTRY_SLUG_RE.test(slug)) {
      return {
        ok: false,
        status: 400,
        message: 'Identificador de ministério inválido. Consulta /feeds/index.json.',
      };
    }
    return { ok: true, route: { kind: 'overdue_questions', ministrySlug: slug } };
  }

  // /feeds/deputado/:id/iniciativas
  if (segments[1] === 'deputado') {
    if (segments.length !== 4 || segments[3] !== 'iniciativas') {
      return {
        ok: false,
        status: 404,
        message:
          'Feed não encontrado. Usa /feeds/deputado/<uuid>/iniciativas ou consulta /feeds/index.json.',
      };
    }
    const id = segments[2];
    if (!isUuid(id)) {
      return {
        ok: false,
        status: 400,
        message: 'Identificador de deputado inválido: esperado um UUID.',
      };
    }
    return { ok: true, route: { kind: 'deputy_initiatives', deputyId: id.toLowerCase() } };
  }

  return { ok: false, status: 404, message: 'Feed não encontrado. Consulta /feeds/index.json.' };
}
