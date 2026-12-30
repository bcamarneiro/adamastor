import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import sitemapFn from '../../../api/sitemap';
import type { ShareBackend } from '../share/load';
import { STATIC_PAGES, THEME_TEXT } from '../share/previews';
import { matchShareRoute } from '../share/routes';
import { BASE_URL } from '../share/site';
import {
  CACHE_SITEMAP,
  CACHE_SITEMAP_NOT_FOUND,
  handleSitemap,
  requestedSitemapKind,
  SITEMAP_KINDS,
} from './handler';
import {
  buildSitemapIndexXml,
  buildUrlsetXml,
  escapeXml,
  formatLastmod,
  latestLastmod,
} from './xml';

const SUPABASE_URL = 'https://sample-project.supabase.co';
const SUPABASE_KEY = 'sample-public-key';
const DEPUTY_1 = '11111111-2222-4333-8444-555555555555';
const DEPUTY_2 = '22222222-3333-4444-8555-666666666666';

const SYNC_ROWS = [
  { dataset: 'informacao_base', last_changed_at: '2026-03-10T07:00:00+00:00' },
  { dataset: 'iniciativas', last_changed_at: '2026-03-15T07:00:00+00:00' },
  { dataset: 'diplomas', last_changed_at: '2026-03-12T07:00:00+00:00' },
  { dataset: 'peticoes', last_changed_at: '2026-03-11T07:00:00+00:00' },
  { dataset: 'agenda', last_changed_at: '2026-03-16T07:00:00+00:00' },
];

function pagedBackend(
  tables: Record<string, unknown[]>,
  options: { failTable?: string; failAtOffset?: number } = {}
) {
  const requests: URL[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    requests.push(url);
    const table = url.pathname.replace('/rest/v1/', '');
    const offset = Number(url.searchParams.get('offset') ?? '0');
    const limit = Number(url.searchParams.get('limit') ?? '1000');

    if (
      options.failTable === table &&
      (options.failAtOffset === undefined || offset >= options.failAtOffset)
    ) {
      return new Response('{"message":"db down"}', { status: 500 });
    }
    if (!(table in tables)) {
      return new Response('{"message":"db error"}', { status: 500 });
    }
    const slice = tables[table].slice(offset, offset + limit);
    return new Response(JSON.stringify(slice), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  const backend: ShareBackend = {
    supabaseUrl: SUPABASE_URL,
    supabaseKey: SUPABASE_KEY,
    fetch: fetchMock as unknown as typeof fetch,
  };
  return { backend, requests, fetchMock };
}

function get(pathAndQuery: string, method = 'GET'): Request {
  return new Request(`${BASE_URL}${pathAndQuery}`, { method });
}

function extractLocs(xml: string): string[] {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

describe('sitemap xml helpers', () => {
  it('escapes XML special characters and strips invalid control characters', () => {
    expect(escapeXml(`a & b < c > d "e" 'f'\u0000`)).toBe(
      'a &amp; b &lt; c &gt; d &quot;e&quot; &apos;f&apos;'
    );
  });

  it('keeps only real calendar dates for lastmod and never invents one', () => {
    expect(formatLastmod('2026-03-15')).toBe('2026-03-15');
    expect(formatLastmod('2026-03-15T07:10:00+00:00')).toBe('2026-03-15');
    expect(formatLastmod('2026-02-30')).toBeNull();
    expect(formatLastmod('not-a-date')).toBeNull();
    expect(formatLastmod('')).toBeNull();
    expect(formatLastmod(null)).toBeNull();
    expect(formatLastmod(undefined)).toBeNull();
  });

  it('picks the latest valid date and returns null when none is valid', () => {
    expect(latestLastmod(['2026-01-10', '2026-03-15T08:00:00Z', null, 'bad'])).toBe('2026-03-15');
    expect(latestLastmod([null, undefined, 'invalid'])).toBeNull();
  });

  it('deduplicates entries and omits lastmod when missing', () => {
    const xml = buildUrlsetXml([
      { loc: `${BASE_URL}/lista`, lastmod: '2026-03-10' },
      { loc: `${BASE_URL}/lista`, lastmod: '2026-03-11' },
      { loc: `${BASE_URL}/about`, lastmod: null },
    ]);
    expect(extractLocs(xml)).toEqual([`${BASE_URL}/lista`, `${BASE_URL}/about`]);
    expect(xml).toContain('<lastmod>2026-03-10</lastmod>');
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
  });

  it('builds a valid sitemapindex document', () => {
    const xml = buildSitemapIndexXml([
      { loc: `${BASE_URL}/sitemaps/paginas.xml`, lastmod: '2026-03-16' },
      { loc: `${BASE_URL}/sitemaps/temas.xml`, lastmod: null },
    ]);
    expect(xml).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain(`<loc>${BASE_URL}/sitemaps/paginas.xml</loc>`);
    expect(xml).toContain('<lastmod>2026-03-16</lastmod>');
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
  });
});

describe('requestedSitemapKind', () => {
  it('resolves index and per-kind paths and query params', () => {
    expect(requestedSitemapKind(get('/sitemap.xml'))).toBe('index');
    expect(requestedSitemapKind(get('/api/sitemap'))).toBe('index');
    expect(requestedSitemapKind(get('/api/sitemap?kind=index'))).toBe('index');
    expect(requestedSitemapKind(get('/sitemaps/votacoes.xml'))).toBe('votacoes');
    expect(requestedSitemapKind(get('/api/sitemap?kind=diplomas'))).toBe('diplomas');
    expect(requestedSitemapKind(get('/sitemaps/desconhecido.xml'))).toBeNull();
    expect(requestedSitemapKind(get('/api/sitemap?kind=desconhecido'))).toBeNull();
  });
});

describe('handleSitemap', () => {
  it('serves a cached sitemap index at /sitemap.xml with real lastmod dates from sync_state', async () => {
    const { backend } = pagedBackend({ sync_state: SYNC_ROWS });
    const response = await handleSitemap(get('/sitemap.xml'), backend);
    const xml = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe(CACHE_SITEMAP);
    expect(xml).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');

    const locs = extractLocs(xml);
    expect(locs).toEqual(SITEMAP_KINDS.map((kind) => `${BASE_URL}/sitemaps/${kind}.xml`));
    expect(xml).toContain('<lastmod>2026-03-16</lastmod>'); // paginas (max across datasets)
    expect(xml).toContain('<lastmod>2026-03-15</lastmod>'); // votacoes / iniciativas
    expect(xml).toContain('<lastmod>2026-03-12</lastmod>'); // diplomas
    expect(xml).toContain('<lastmod>2026-03-11</lastmod>'); // peticoes
    expect(xml).toContain('<lastmod>2026-03-10</lastmod>'); // deputados / partidos / distritos
  });

  it('omits lastmod in sitemap index when sync_state has no rows, rather than inventing dates', async () => {
    const { backend } = pagedBackend({ sync_state: [] });
    const response = await handleSitemap(get('/sitemap.xml'), backend);
    const xml = await response.text();

    expect(response.status).toBe(200);
    expect(xml).not.toContain('<lastmod>');
    expect(extractLocs(xml)).toHaveLength(SITEMAP_KINDS.length);
  });

  it('serves paginas.xml with all static routes and omits lastmod for editorial pages', async () => {
    const { backend } = pagedBackend({ sync_state: SYNC_ROWS });
    const response = await handleSitemap(get('/sitemaps/paginas.xml'), backend);
    const xml = await response.text();

    expect(response.status).toBe(200);
    const locs = extractLocs(xml);
    expect(locs).toContain(`${BASE_URL}/`);
    for (const pagePath of Object.keys(STATIC_PAGES)) {
      expect(locs).toContain(`${BASE_URL}${pagePath}`);
      expect(matchShareRoute(pagePath)).not.toBeNull();
    }
    // Purely editorial pages have no fabricated lastmod.
    const aboutBlock = /<url>\s*<loc>[^<]*\/about<\/loc>[\s\S]*?<\/url>/.exec(xml)?.[0] ?? '';
    expect(aboutBlock).not.toContain('<lastmod>');
    // Data-backed list pages carry their real dataset change date.
    const diplomasBlock = /<url>\s*<loc>[^<]*\/diplomas<\/loc>[\s\S]*?<\/url>/.exec(xml)?.[0] ?? '';
    expect(diplomasBlock).toContain('<lastmod>2026-03-12</lastmod>');
  });

  it('serves deputados, partidos, distritos, and temas with only valid 200-answering URLs', async () => {
    const { backend, requests } = pagedBackend({
      sync_state: SYNC_ROWS,
      deputy_details: [{ id: DEPUTY_1 }, { id: 'not-a-uuid' }, { id: DEPUTY_2 }],
      party_stats: [{ acronym: 'PS' }, { acronym: 'CDS-PP' }, { acronym: 'BAD_WILD' }],
      districts: [{ slug: 'lisboa' }, { slug: 'fora-da-europa' }, { slug: 'bad slug' }],
    });

    const depRes = await handleSitemap(get('/sitemaps/deputados.xml'), backend);
    const depXml = await depRes.text();
    expect(extractLocs(depXml)).toEqual([
      `${BASE_URL}/deputado/${DEPUTY_1}`,
      `${BASE_URL}/deputado/${DEPUTY_2}`,
    ]);
    const depReq = requests.find((u) => u.pathname.endsWith('/deputy_details'));
    expect(depReq?.searchParams.get('is_active')).toBe('eq.true');
    expect(depReq?.searchParams.get('select')).toBe('id');

    const partyRes = await handleSitemap(get('/sitemaps/partidos.xml'), backend);
    expect(extractLocs(await partyRes.text())).toEqual([
      `${BASE_URL}/partidos/ps`,
      `${BASE_URL}/partidos/cds-pp`,
    ]);

    const distRes = await handleSitemap(get('/sitemaps/distritos.xml'), backend);
    const distLocs = extractLocs(await distRes.text());
    expect(distLocs).toEqual([
      `${BASE_URL}/distrito/lisboa`,
      `${BASE_URL}/distrito/fora-da-europa`,
      `${BASE_URL}/semana/lisboa`,
      `${BASE_URL}/semana/fora-da-europa`,
    ]);
    for (const loc of distLocs) {
      expect(matchShareRoute(new URL(loc).pathname)).not.toBeNull();
    }

    const themeRes = await handleSitemap(get('/sitemaps/temas.xml'), backend);
    const themeLocs = extractLocs(await themeRes.text());
    expect(themeLocs).toHaveLength(Object.keys(THEME_TEXT).length);
    for (const loc of themeLocs) {
      expect(matchShareRoute(new URL(loc).pathname)).not.toBeNull();
    }
  });

  it('pages through large tables (votes, initiatives, diplomas, petitions) until exhausted', async () => {
    const votes = [
      { external_id: 'V-1', voted_at: '2026-01-01' },
      { external_id: 'V-2', voted_at: '2026-01-02' },
      { external_id: 'V-3', voted_at: '2026-01-03' },
      { external_id: 'V-4', voted_at: null },
      { external_id: 'V-5', voted_at: '2026-01-05' },
    ];
    const { backend, requests } = pagedBackend({ party_votes: votes });

    const response = await handleSitemap(get('/sitemaps/votacoes.xml'), backend, { pageSize: 2 });
    const xml = await response.text();

    expect(response.status).toBe(200);
    expect(requests.map((u) => u.searchParams.get('offset'))).toEqual(['0', '2', '4']);
    expect(extractLocs(xml)).toEqual(votes.map((v) => `${BASE_URL}/votacoes/${v.external_id}`));
    expect(xml).toContain('<lastmod>2026-01-05</lastmod>');
    // V-4 has null voted_at, so only 4 entries have lastmod.
    expect(xml.match(/<lastmod>/g)).toHaveLength(4);
  });

  it('filters initiatives, canonical diplomas, and petitions by legislature 17 and never selects petition author', async () => {
    const { backend, requests } = pagedBackend({
      initiatives: [{ external_id: '3001', submitted_at: '2026-02-01' }],
      diplomas: [
        {
          external_id: 'D-10',
          published_at: '2026-04-02',
          dar_published_at: '2026-03-20',
          activity_date: '2026-04-02',
        },
        {
          external_id: 'D-11',
          published_at: null,
          dar_published_at: null,
          activity_date: null,
        },
      ],
      petitions: [
        {
          external_id: 'P-77',
          entered_at: '2026-01-20',
          debate_at: null,
          archived_at: '2026-02-15',
        },
      ],
    });

    const iniRes = await handleSitemap(get('/sitemaps/iniciativas.xml'), backend);
    expect(extractLocs(await iniRes.text())).toEqual([`${BASE_URL}/initiatives/3001/details`]);
    const iniReq = requests.find((u) => u.pathname.endsWith('/initiatives'));
    expect(iniReq?.searchParams.get('legislature')).toBe('eq.17');

    const dipRes = await handleSitemap(get('/sitemaps/diplomas.xml'), backend);
    const dipXml = await dipRes.text();
    expect(extractLocs(dipXml)).toEqual([`${BASE_URL}/diplomas/D-10`, `${BASE_URL}/diplomas/D-11`]);
    expect(dipXml.match(/<lastmod>/g)).toHaveLength(1);
    expect(dipXml).toContain('<lastmod>2026-04-02</lastmod>');
    const dipReq = requests.find((u) => u.pathname.endsWith('/diplomas'));
    expect(dipReq?.searchParams.get('legislature')).toBe('eq.17');
    expect(dipReq?.searchParams.get('superseded_by_external_id')).toBe('is.null');

    const petRes = await handleSitemap(get('/sitemaps/peticoes.xml'), backend);
    const petXml = await petRes.text();
    expect(extractLocs(petXml)).toEqual([`${BASE_URL}/peticoes/P-77`]);
    expect(petXml).toContain('<lastmod>2026-02-15</lastmod>');
    const petReq = requests.find((u) => u.pathname.endsWith('/petitions'));
    expect(petReq?.searchParams.get('legislature')).toBe('eq.17');
    expect(petReq?.searchParams.get('select')).not.toContain('author');
  });

  it('answers 503 with no-store (never an empty or partial sitemap) when the database fails', async () => {
    // Failure on sitemap index
    const indexFail = pagedBackend({});
    const indexRes = await handleSitemap(get('/sitemap.xml'), indexFail.backend);
    expect(indexRes.status).toBe(503);
    expect(indexRes.headers.get('Cache-Control')).toBe('no-store');
    expect(indexRes.headers.get('Retry-After')).toBe('60');
    expect(await indexRes.text()).not.toContain('<sitemapindex');

    // Failure mid-pagination on a child sitemap
    const midFail = pagedBackend(
      {
        party_votes: [
          { external_id: 'V-1', voted_at: '2026-01-01' },
          { external_id: 'V-2', voted_at: '2026-01-02' },
          { external_id: 'V-3', voted_at: '2026-01-03' },
        ],
      },
      { failTable: 'party_votes', failAtOffset: 2 }
    );
    const midRes = await handleSitemap(get('/sitemaps/votacoes.xml'), midFail.backend, {
      pageSize: 2,
    });
    expect(midRes.status).toBe(503);
    expect(midRes.headers.get('Cache-Control')).toBe('no-store');
    expect(await midRes.text()).not.toContain('<urlset');

    // Missing database config
    const unconfigured: ShareBackend = {
      supabaseUrl: undefined,
      supabaseKey: undefined,
      fetch: vi.fn() as unknown as typeof fetch,
    };
    expect((await handleSitemap(get('/sitemap.xml'), unconfigured)).status).toBe(503);
  });

  it('answers 404 for unknown sitemap kinds and 405 for non-read methods', async () => {
    const { backend } = pagedBackend({ sync_state: SYNC_ROWS });
    const notFound = await handleSitemap(get('/sitemaps/inexistente.xml'), backend);
    expect(notFound.status).toBe(404);
    expect(notFound.headers.get('Cache-Control')).toBe(CACHE_SITEMAP_NOT_FOUND);

    const methodNotAllowed = await handleSitemap(get('/sitemap.xml', 'POST'), backend);
    expect(methodNotAllowed.status).toBe(405);
    expect(methodNotAllowed.headers.get('Allow')).toBe('GET, HEAD');

    const head = await handleSitemap(get('/sitemap.xml', 'HEAD'), backend);
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
  });
});

describe('api/sitemap function and public files', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', SUPABASE_URL);
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', SUPABASE_KEY);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('replaces the static public/sitemap.xml and keeps robots.txt pointing to /sitemap.xml', () => {
    expect(existsSync(path.resolve(process.cwd(), 'public', 'sitemap.xml'))).toBe(false);
    const robots = readFileSync(path.resolve(process.cwd(), 'public', 'robots.txt'), 'utf8');
    expect(robots).toContain(`Sitemap: ${BASE_URL}/sitemap.xml`);
  });

  it('answers through the Vercel Function entrypoint', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(SYNC_ROWS), { status: 200 }))
    );

    const response = await sitemapFn.fetch(new Request(`${BASE_URL}/api/sitemap`));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<sitemapindex');
  });
});
