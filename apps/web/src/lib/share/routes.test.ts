import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { STATIC_PAGES } from './previews';
import { matchShareRoute, normalizePath } from './routes';

const UUID = '11111111-2222-4333-8444-555555555555';

describe('matchShareRoute', () => {
  it('recognises each page that has a preview of its own', () => {
    expect(matchShareRoute('/')).toEqual({ kind: 'home' });
    expect(matchShareRoute('/votacoes/V-420')).toEqual({ kind: 'vote', id: 'V-420' });
    expect(matchShareRoute('/initiatives/300123/details')).toEqual({
      kind: 'initiative',
      id: '300123',
    });
    expect(matchShareRoute(`/deputado/${UUID}`)).toEqual({ kind: 'deputy', id: UUID });
    expect(matchShareRoute('/partidos/ps')).toEqual({ kind: 'party', id: 'ps' });
    expect(matchShareRoute('/distrito/braga')).toEqual({ kind: 'district', id: 'braga' });
    expect(matchShareRoute('/semana')).toEqual({ kind: 'static', path: '/semana' });
    expect(matchShareRoute('/semana/braga')).toEqual({ kind: 'week', id: 'braga' });
    expect(matchShareRoute('/diplomas/D-900')).toEqual({ kind: 'diploma', id: 'D-900' });
    expect(matchShareRoute('/peticoes/P-77')).toEqual({ kind: 'petition', id: 'P-77' });
  });

  it('recognises every list page, before any identifier pattern', () => {
    for (const page of Object.keys(STATIC_PAGES)) {
      expect(matchShareRoute(page)).toEqual({ kind: 'static', path: page });
    }
    expect(matchShareRoute('/partidos/comparar')).toEqual({
      kind: 'static',
      path: '/partidos/comparar',
    });
  });

  it('accepts a path without the leading slash, with a trailing one or with a query', () => {
    expect(matchShareRoute('votacoes/V-420')).toEqual({ kind: 'vote', id: 'V-420' });
    expect(matchShareRoute('/votacoes/V-420/')).toEqual({ kind: 'vote', id: 'V-420' });
    expect(matchShareRoute('/votacoes/V-420?utm=x#y')).toEqual({ kind: 'vote', id: 'V-420' });
  });

  it('refuses an identifier that could change the query sent to the database', () => {
    for (const id of [
      'V-420,id.neq.0',
      'V-420)',
      '(a',
      'a.b',
      'a*',
      'a%25',
      'a b',
      'a&select=*',
      'a=b',
      'a:b',
      "a'b",
      'a"b',
      'a<b',
      '..',
      'é',
    ]) {
      expect(matchShareRoute(`/votacoes/${id}`), id).toBeNull();
      expect(matchShareRoute(`/diplomas/${id}`), id).toBeNull();
      expect(matchShareRoute(`/distrito/${id}`), id).toBeNull();
    }
  });

  it('refuses an identifier longer than 64 characters and an empty one', () => {
    expect(matchShareRoute(`/votacoes/${'a'.repeat(64)}`)).not.toBeNull();
    expect(matchShareRoute(`/votacoes/${'a'.repeat(65)}`)).toBeNull();
    expect(matchShareRoute('/votacoes//')).toEqual({ kind: 'static', path: '/votacoes' });
  });

  it('only looks a deputy up by a uuid', () => {
    expect(matchShareRoute('/deputado/123')).toBeNull();
    expect(matchShareRoute('/deputado/maria-exemplo')).toBeNull();
  });

  it('has nothing for unknown routes or empty inputs', () => {
    for (const other of [
      null,
      undefined,
      '',
      '/nao-existe',
      '/votacoes/V-420/extra',
      '/initiatives/300123',
      '/api/share',
      '/../etc/passwd',
      'https://example.com/votacoes/V-420',
    ]) {
      expect(matchShareRoute(other), String(other)).toBeNull();
    }
  });
});

describe('normalizePath', () => {
  it('gives the path as the router sees it', () => {
    expect(normalizePath('votacoes')).toBe('/votacoes');
    expect(normalizePath('//votacoes//V-1/')).toBe('/votacoes/V-1');
    expect(normalizePath('')).toBe('/');
    expect(normalizePath(null)).toBe('/');
  });
});

describe('vercel.json', () => {
  const config = JSON.parse(readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
    functions: Record<string, { includeFiles?: string }>;
    redirects: Array<{ source: string; destination: string; has?: unknown }>;
    buildCommand: string;
  };
  const sources = config.rewrites.map((rewrite) => rewrite.source);

  it('ends with the rewrite that answers every other address with a real 404', () => {
    expect(config.rewrites[config.rewrites.length - 1]).toEqual({
      source: '/((?!api/|assets/|app-shell\\.html$).*)',
      destination: '/api/share?path=/nao-existe',
    });
  });

  it('routes sitemaps, images, feeds and pages to their own functions', () => {
    for (const { source, destination } of config.rewrites.slice(0, -1)) {
      if (source === '/sitemap.xml' || source.startsWith('/sitemaps/')) {
        expect(destination).toMatch(/^\/api\/sitemap/);
      } else if (source.startsWith('/og/')) {
        expect(destination).toMatch(/^\/api\/og\?path=\//);
      } else if (source.startsWith('/feeds/')) {
        expect(destination).toMatch(/^\/api\/feeds\?path=\/feeds\//);
      } else if (source.startsWith('/ingest/')) {
        // Audience measurement: the European servers of PostHog, and nowhere else.
        expect(destination).toBe('https://eu.i.posthog.com/:path');
      } else {
        expect(destination).toMatch(/^\/api\/share\?path=\//);
      }
    }
  });

  it('includes /sitemap.xml, per-kind sitemaps, and district routes', () => {
    expect(sources).toContain('/sitemap.xml');
    expect(sources).toContain('/sitemaps/:kind([a-z0-9-]+).xml');
    // Only runs because the build leaves no index.html: a static file wins over a rewrite.
    expect(sources).toContain('/');
    expect(sources.some((source) => source.includes('|distrito|'))).toBe(true);
  });

  it('names every list page that has a preview, for the page and for its image', () => {
    const named = (prefix: string) =>
      new RegExp(`^${prefix}/:page\\(([^)]*)\\)$`)
        .exec(sources.find((source) => source.startsWith(`${prefix}/:page(`)) ?? '')?.[1]
        .split('|') ?? [];

    const singleSegment = Object.keys(STATIC_PAGES)
      .filter((page) => page.lastIndexOf('/') === 0)
      .map((page) => page.slice(1))
      .sort();
    expect([...named('')].sort()).toEqual(singleSegment);
    expect([...named('/og')].sort()).toEqual(singleSegment);
    expect(sources).toContain('/:section(partidos|distritos)/comparar');
    expect(sources).toContain('/og/:section(partidos|distritos)/comparar');
  });

  it('gives the page function the built page, renamed so that no static index.html wins over it', () => {
    expect(config.buildCommand).toBe('bun run build && mv dist/index.html dist/app-shell.html');
    expect(config.functions['api/share.ts'].includeFiles).toBe('dist/app-shell.html');
  });

  /** The rules use only named groups with a pattern, which is all this needs to read. */
  const matcher = (source: string) =>
    new RegExp(
      `^${source.replace(/:(\w+)(\*|\()?/g, (_all, _name, next) => (next === '(' ? '(' : next === '*' ? '.*' : '[^/]+'))}$`
    );

  it('answers every page of the app through the page function or a redirect', () => {
    const app = readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const uuid = '11111111-2222-4333-8444-555555555555';
    const pages = [...app.matchAll(/<Route path="([^"*]+)"/g)]
      .map(([, page]) => (page.startsWith(':selected') ? `initiatives/${page}` : page))
      .map((page) => `/${page.replace(/^\//, '')}`)
      .map((page) => page.replace(':tema', 'habitacao').replace(/:\w+/g, uuid));
    expect(pages.length).toBeGreaterThan(30);

    for (const page of pages) {
      if (config.redirects.some(({ source, has }) => !has && matcher(source).test(page))) continue;
      const first = config.rewrites.find(({ source }) => matcher(source).test(page));
      expect(first?.destination, page).toMatch(/^\/api\/share\?path=\//);
      expect(first?.destination, page).not.toContain('nao-existe');
      expect(matchShareRoute(page), page).not.toBeNull();
    }
  });

  it('drops a final slash only from pages of this site', () => {
    const rule = config.redirects.find(({ destination }) => destination === '/:path');
    const slash = matcher(rule?.source ?? '');
    expect(slash.test('/votacoes/')).toBe(true);
    expect(slash.test('/partidos/ps/')).toBe(true);
    // An address of another site, the visit count and the functions are left alone.
    for (const other of ['//evil.com/', '/', '/ingest/e/', '/api/mcp/', '/feeds/votacoes/']) {
      expect(slash.test(other), other).toBe(false);
    }
  });
});
