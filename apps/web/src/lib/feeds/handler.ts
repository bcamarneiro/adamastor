import {
  type AtomFeed,
  computeEtag,
  formatHttpDate,
  isNotModified,
  renderAtomFeed,
} from './atom.js';
import {
  buildDeputyInitiativesFeed,
  buildFeedIndex,
  buildLawsFeed,
  buildOverdueQuestionsFeed,
  buildSearchFeed,
  buildThemeFeed,
  buildVetoesFeed,
  buildVotesFeed,
  FeedNotFoundError,
} from './builders.js';
import { createFeedRestClient, FeedBackendError, type FeedEnv, type FeedFetch } from './rest.js';
import { matchFeedRequest } from './routes.js';

export const CACHE_FEED = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
export const CACHE_SEARCH = 'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600';
export const CACHE_INDEX_FALLBACK = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600';
export const CACHE_NOT_FOUND = 'public, max-age=0, s-maxage=60';

const COMMON_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD',
  'X-Content-Type-Options': 'nosniff',
};

export interface FeedHandlerDeps {
  env: FeedEnv;
  fetch?: FeedFetch;
  now?: () => Date;
}

function plainText(
  status: number,
  message: string,
  extraHeaders: Record<string, string> = {},
  isHead = false
): Response {
  return new Response(isHead ? null : `${message}\n`, {
    status,
    headers: {
      ...COMMON_HEADERS,
      'Content-Type': 'text/plain; charset=utf-8',
      ...extraHeaders,
    },
  });
}

function cachedResponse(
  request: Request,
  body: string,
  contentType: string,
  lastModifiedIso: string,
  cacheControl: string
): Response {
  const etag = computeEtag(body);
  const lastModified = formatHttpDate(lastModifiedIso);
  const headers: Record<string, string> = {
    ...COMMON_HEADERS,
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    ETag: etag,
    'Last-Modified': lastModified,
  };

  if (isNotModified(request, etag, lastModifiedIso)) {
    return new Response(null, { status: 304, headers });
  }

  return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers });
}

/**
 * Handles all `/feeds/*` requests (Atom 1.0 feeds and `/feeds/index.json`).
 * Never logs queries or errors; invalid parameters answer 400 or 404 in plain text,
 * database failures answer 503 in plain text.
 */
export async function handleFeedRequest(
  request: Request,
  deps: FeedHandlerDeps
): Promise<Response> {
  const isHead = request.method === 'HEAD';
  if (request.method !== 'GET' && !isHead) {
    return plainText(
      405,
      'Método não permitido. Usa GET ou HEAD.',
      { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' },
      false
    );
  }

  const matched = matchFeedRequest(request);
  if (!matched.ok) {
    return plainText(
      matched.status,
      matched.message,
      { 'Cache-Control': matched.status === 404 ? CACHE_NOT_FOUND : 'no-store' },
      isHead
    );
  }

  const now = deps.now?.() ?? new Date();
  const client = createFeedRestClient(deps.env, deps.fetch);
  const ctx = { client, now };

  try {
    if (matched.route.kind === 'index') {
      const { document, complete } = await buildFeedIndex(ctx);
      const json = `${JSON.stringify(document, null, 2)}\n`;
      return cachedResponse(
        request,
        json,
        'application/json; charset=utf-8',
        document.updated_at,
        complete ? CACHE_FEED : CACHE_INDEX_FALLBACK
      );
    }

    let feed: AtomFeed;
    let cacheControl = CACHE_FEED;

    switch (matched.route.kind) {
      case 'votes':
        feed = await buildVotesFeed(ctx);
        break;
      case 'theme':
        feed = await buildThemeFeed(matched.route.themeId, ctx);
        break;
      case 'laws':
        feed = await buildLawsFeed(ctx);
        break;
      case 'vetoes':
        feed = await buildVetoesFeed(ctx);
        break;
      case 'overdue_questions':
        feed = await buildOverdueQuestionsFeed(matched.route.ministrySlug, ctx);
        break;
      case 'deputy_initiatives':
        feed = await buildDeputyInitiativesFeed(matched.route.deputyId, ctx);
        break;
      case 'search':
        feed = await buildSearchFeed(matched.route.query, ctx);
        cacheControl = CACHE_SEARCH;
        break;
    }

    const xml = renderAtomFeed(feed);
    return cachedResponse(
      request,
      xml,
      'application/atom+xml; charset=utf-8',
      feed.updated,
      cacheControl
    );
  } catch (error) {
    if (error instanceof FeedNotFoundError) {
      return plainText(404, error.message, { 'Cache-Control': CACHE_NOT_FOUND }, isHead);
    }
    if (error instanceof FeedBackendError) {
      return plainText(
        503,
        'Base de dados temporariamente indisponível. Tenta novamente mais tarde.',
        { 'Cache-Control': 'no-store', 'Retry-After': '60' },
        isHead
      );
    }
    return plainText(
      503,
      'Serviço temporariamente indisponível. Tenta novamente mais tarde.',
      { 'Cache-Control': 'no-store', 'Retry-After': '60' },
      isHead
    );
  }
}
