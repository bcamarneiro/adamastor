import type { ShareBackend } from '../share/load.js';
import { STATIC_PAGES, THEME_TEXT } from '../share/previews.js';
import { isUuid, isValidSegmentId } from '../share/routes.js';
import { BASE_URL } from '../share/site.js';
import { buildSitemapIndexXml, buildUrlsetXml, latestLastmod, type SitemapEntry } from './xml.js';

/** Current legislature, matching `CURRENT_LEGISLATURE` in `packages/shared`. */
export const SITEMAP_LEGISLATURE = 17;

/** PostgREST row window per page; matches Supabase's default 1,000-row ceiling. */
export const SITEMAP_PAGE_SIZE = 1000;

/** Protocol ceiling is 50,000 URLs per sitemap file. */
export const SITEMAP_MAX_PAGES = 50;

/** CDN cache: 1 hour fresh, 24 hours stale-while-revalidate to protect the shared database. */
export const CACHE_SITEMAP = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';

/** Sitemaps of unknown kind: short CDN cache. */
export const CACHE_SITEMAP_NOT_FOUND = 'public, max-age=0, s-maxage=300';

const DEFAULT_TIMEOUT_MS = 5000;

export const SITEMAP_KINDS = [
  'paginas',
  'deputados',
  'partidos',
  'distritos',
  'temas',
  'votacoes',
  'iniciativas',
  'diplomas',
  'peticoes',
] as const;

export type SitemapKind = (typeof SITEMAP_KINDS)[number];

export function isSitemapKind(value: string): value is SitemapKind {
  return (SITEMAP_KINDS as readonly string[]).includes(value);
}

class DatabaseUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

async function fetchTablePage<T>(
  backend: ShareBackend,
  table: string,
  query: Record<string, string>
): Promise<T[]> {
  if (!backend.supabaseUrl || !backend.supabaseKey) {
    throw new DatabaseUnavailableError('Database configuration missing');
  }

  let url: URL;
  try {
    url = new URL(`/rest/v1/${table}`, backend.supabaseUrl);
  } catch {
    throw new DatabaseUnavailableError('Invalid database URL');
  }
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }

  let response: Response;
  try {
    response = await backend.fetch(url, {
      headers: {
        apikey: backend.supabaseKey,
        Authorization: `Bearer ${backend.supabaseKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(backend.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
  } catch (error) {
    throw new DatabaseUnavailableError(
      error instanceof Error ? error.message : 'Database request failed'
    );
  }

  if (!response.ok) {
    throw new DatabaseUnavailableError(`Database responded ${response.status} for ${table}`);
  }

  let rows: unknown;
  try {
    rows = await response.json();
  } catch {
    throw new DatabaseUnavailableError(`Invalid JSON response for ${table}`);
  }

  if (!Array.isArray(rows)) {
    throw new DatabaseUnavailableError(`Unexpected payload for ${table}`);
  }

  return rows as T[];
}

/**
 * Fetches every row matching `query` in fixed-size pages. Throws `DatabaseUnavailableError`
 * if any page fails so a broken database never produces a truncated or empty sitemap.
 */
export async function fetchAllPages<T>(
  backend: ShareBackend,
  table: string,
  query: Record<string, string>,
  pageSize = SITEMAP_PAGE_SIZE
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 0; page < SITEMAP_MAX_PAGES; page++) {
    const rows = await fetchTablePage<T>(backend, table, {
      ...query,
      limit: String(pageSize),
      offset: String(page * pageSize),
    });
    all.push(...rows);
    if (rows.length < pageSize) break;
  }
  return all;
}

interface SyncStateRow {
  dataset: string;
  last_changed_at: string | null;
}

async function fetchSyncDates(backend: ShareBackend): Promise<Map<string, string | null>> {
  const rows = await fetchTablePage<SyncStateRow>(backend, 'sync_state', {
    select: 'dataset,last_changed_at',
    limit: '100',
  });
  return new Map(rows.map((row) => [row.dataset, row.last_changed_at]));
}

function maxDatasetDate(dates: Map<string, string | null>, datasets: string[]): string | null {
  return latestLastmod(datasets.map((dataset) => dates.get(dataset)));
}

function maxAllDatasetDates(dates: Map<string, string | null>): string | null {
  return latestLastmod([...dates.values()]);
}

/** Dataset(s) behind each static page; omitted when a page is purely editorial. */
const STATIC_PAGE_DATASETS: Partial<Record<string, string[]>> = {
  '/': ['informacao_base', 'iniciativas', 'diplomas', 'peticoes', 'agenda'],
  '/lista': ['informacao_base'],
  '/partidos': ['informacao_base'],
  '/partidos/comparar': ['informacao_base'],
  '/distritos': ['informacao_base'],
  '/distritos/comparar': ['informacao_base'],
  '/report-card': ['informacao_base'],
  '/semana': ['informacao_base', 'iniciativas', 'perguntas', 'agenda'],
  '/votacoes': ['iniciativas'],
  '/como-votavas': ['iniciativas'],
  '/initiatives': ['iniciativas'],
  '/diplomas': ['diplomas'],
  '/peticoes': ['peticoes'],
  '/agenda': ['agenda'],
  '/perguntas': ['perguntas'],
  '/temas': ['iniciativas', 'diplomas', 'peticoes', 'perguntas'],
};

const INDEX_DATASETS: Record<SitemapKind, string[] | 'all'> = {
  paginas: 'all',
  deputados: ['informacao_base'],
  partidos: ['informacao_base'],
  distritos: ['informacao_base'],
  temas: ['iniciativas', 'diplomas', 'peticoes', 'perguntas'],
  votacoes: ['iniciativas'],
  iniciativas: ['iniciativas'],
  diplomas: ['diplomas'],
  peticoes: ['peticoes'],
};

async function buildIndex(backend: ShareBackend): Promise<string> {
  const dates = await fetchSyncDates(backend);
  const allMax = maxAllDatasetDates(dates);

  const entries: SitemapEntry[] = SITEMAP_KINDS.map((kind) => {
    const scope = INDEX_DATASETS[kind];
    const lastmod = scope === 'all' ? allMax : maxDatasetDate(dates, scope);
    return {
      loc: `${BASE_URL}/sitemaps/${kind}.xml`,
      lastmod,
    };
  });

  return buildSitemapIndexXml(entries);
}

async function buildKindEntries(
  kind: SitemapKind,
  backend: ShareBackend,
  pageSize = SITEMAP_PAGE_SIZE
): Promise<SitemapEntry[]> {
  switch (kind) {
    case 'paginas': {
      const dates = await fetchSyncDates(backend);
      const allMax = maxAllDatasetDates(dates);
      const paths = ['/', ...Object.keys(STATIC_PAGES)];
      return paths.map((pagePath) => {
        const datasets = STATIC_PAGE_DATASETS[pagePath];
        const lastmod =
          pagePath === '/dados' ? allMax : datasets ? maxDatasetDate(dates, datasets) : null;
        return {
          loc: pagePath === '/' ? `${BASE_URL}/` : `${BASE_URL}${pagePath}`,
          lastmod,
        };
      });
    }

    case 'deputados': {
      const [rows, dates] = await Promise.all([
        fetchAllPages<{ id: string }>(
          backend,
          'deputy_details',
          { select: 'id', is_active: 'eq.true', order: 'id.asc' },
          pageSize
        ),
        fetchSyncDates(backend),
      ]);
      const lastmod = dates.get('informacao_base') ?? null;
      return rows
        .filter((row) => typeof row.id === 'string' && isUuid(row.id))
        .map((row) => ({
          loc: `${BASE_URL}/deputado/${encodeURIComponent(row.id)}`,
          lastmod,
        }));
    }

    case 'partidos': {
      const [rows, dates] = await Promise.all([
        fetchAllPages<{ acronym: string }>(
          backend,
          'party_stats',
          { select: 'acronym', order: 'acronym.asc' },
          pageSize
        ),
        fetchSyncDates(backend),
      ]);
      const lastmod = dates.get('informacao_base') ?? null;
      return rows
        .map((row) => row.acronym?.trim().toLowerCase() ?? '')
        .filter((slug) => slug !== '' && !slug.includes('_') && isValidSegmentId(slug))
        .map((slug) => ({
          loc: `${BASE_URL}/partidos/${encodeURIComponent(slug)}`,
          lastmod,
        }));
    }

    case 'distritos': {
      const [rows, dates] = await Promise.all([
        fetchAllPages<{ slug: string }>(
          backend,
          'districts',
          { select: 'slug', order: 'slug.asc' },
          pageSize
        ),
        fetchSyncDates(backend),
      ]);
      const lastmod = dates.get('informacao_base') ?? null;
      const weekLastmod = maxDatasetDate(dates, [
        'informacao_base',
        'iniciativas',
        'perguntas',
        'agenda',
      ]);
      const slugs = rows
        .map((row) => row.slug?.trim() ?? '')
        .filter((slug) => isValidSegmentId(slug));
      return [
        ...slugs.map((slug) => ({
          loc: `${BASE_URL}/distrito/${encodeURIComponent(slug)}`,
          lastmod,
        })),
        ...slugs.map((slug) => ({
          loc: `${BASE_URL}/semana/${encodeURIComponent(slug)}`,
          lastmod: weekLastmod,
        })),
      ];
    }

    case 'temas': {
      const dates = await fetchSyncDates(backend);
      const lastmod = maxDatasetDate(dates, ['iniciativas', 'diplomas', 'peticoes', 'perguntas']);
      return Object.keys(THEME_TEXT).map((id) => ({
        loc: `${BASE_URL}/temas/${encodeURIComponent(id)}`,
        lastmod,
      }));
    }

    case 'votacoes': {
      const rows = await fetchAllPages<{ external_id: string; voted_at: string | null }>(
        backend,
        'party_votes',
        { select: 'external_id,voted_at', order: 'external_id.asc' },
        pageSize
      );
      return rows
        .filter((row) => typeof row.external_id === 'string' && isValidSegmentId(row.external_id))
        .map((row) => ({
          loc: `${BASE_URL}/votacoes/${encodeURIComponent(row.external_id)}`,
          lastmod: row.voted_at,
        }));
    }

    case 'iniciativas': {
      const rows = await fetchAllPages<{ external_id: string; submitted_at: string | null }>(
        backend,
        'initiatives',
        {
          select: 'external_id,submitted_at',
          legislature: `eq.${SITEMAP_LEGISLATURE}`,
          order: 'external_id.asc',
        },
        pageSize
      );
      return rows
        .filter((row) => typeof row.external_id === 'string' && isValidSegmentId(row.external_id))
        .map((row) => ({
          loc: `${BASE_URL}/initiatives/${encodeURIComponent(row.external_id)}/details`,
          lastmod: row.submitted_at,
        }));
    }

    case 'diplomas': {
      const rows = await fetchAllPages<{
        external_id: string;
        published_at: string | null;
        dar_published_at: string | null;
        activity_date: string | null;
      }>(
        backend,
        'diplomas',
        {
          select: 'external_id,published_at,dar_published_at,activity_date',
          legislature: `eq.${SITEMAP_LEGISLATURE}`,
          superseded_by_external_id: 'is.null',
          order: 'external_id.asc',
        },
        pageSize
      );
      return rows
        .filter((row) => typeof row.external_id === 'string' && isValidSegmentId(row.external_id))
        .map((row) => ({
          loc: `${BASE_URL}/diplomas/${encodeURIComponent(row.external_id)}`,
          lastmod: latestLastmod([row.published_at, row.dar_published_at, row.activity_date]),
        }));
    }

    case 'peticoes': {
      // `author` is never requested: a petitioner is a private citizen.
      const rows = await fetchAllPages<{
        external_id: string;
        entered_at: string | null;
        debate_at: string | null;
        archived_at: string | null;
      }>(
        backend,
        'petitions',
        {
          select: 'external_id,entered_at,debate_at,archived_at',
          legislature: `eq.${SITEMAP_LEGISLATURE}`,
          order: 'external_id.asc',
        },
        pageSize
      );
      return rows
        .filter((row) => typeof row.external_id === 'string' && isValidSegmentId(row.external_id))
        .map((row) => ({
          loc: `${BASE_URL}/peticoes/${encodeURIComponent(row.external_id)}`,
          lastmod: latestLastmod([row.archived_at, row.debate_at, row.entered_at]),
        }));
    }
  }
}

/** Resolves the sitemap target from `?kind=` or from `/sitemaps/<kind>.xml`. */
export function requestedSitemapKind(request: Request): 'index' | SitemapKind | null {
  const url = new URL(request.url);
  const param = url.searchParams.get('kind');
  if (param !== null) {
    const clean = param.trim().toLowerCase();
    if (clean === '' || clean === 'index') return 'index';
    return isSitemapKind(clean) ? clean : null;
  }

  const pathMatch = /^\/sitemaps\/([a-z0-9-]+)\.xml$/i.exec(url.pathname);
  if (pathMatch) {
    const kind = pathMatch[1].toLowerCase();
    return isSitemapKind(kind) ? kind : null;
  }

  if (url.pathname === '/sitemap.xml' || url.pathname === '/api/sitemap') {
    return 'index';
  }

  return null;
}

export interface SitemapOptions {
  pageSize?: number;
}

export async function handleSitemap(
  request: Request,
  backend: ShareBackend,
  options: SitemapOptions = {}
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }

  const target = requestedSitemapKind(request);
  if (!target) {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': CACHE_SITEMAP_NOT_FOUND,
      },
    });
  }

  try {
    const xml =
      target === 'index'
        ? await buildIndex(backend)
        : buildUrlsetXml(await buildKindEntries(target, backend, options.pageSize));

    return new Response(request.method === 'HEAD' ? null : xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': CACHE_SITEMAP,
      },
    });
  } catch {
    return new Response('Service Unavailable', {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': '60',
      },
    });
  }
}
