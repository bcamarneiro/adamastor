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
  };
  const sources = config.rewrites.map((rewrite) => rewrite.source);

  it('still ends with the rewrite that serves the app for every other address', () => {
    expect(config.rewrites[config.rewrites.length - 1]).toEqual({
      source: '/((?!api/).*)',
      destination: '/index.html',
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
    // Vercel serves the static index.html before rewrites, so a rule for '/' would never run.
    expect(sources).not.toContain('/');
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

  it('gives the page function the built index.html', () => {
    expect(config.functions['api/share.ts'].includeFiles).toBe('dist/index.html');
  });
});
