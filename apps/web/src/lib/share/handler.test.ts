import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  CACHE_FALLBACK,
  CACHE_FOUND,
  handleShare,
  imageOrigin,
  loadCard,
  requestedRoute,
} from './handler';
import type { ShareBackend } from './load';
import { BASE_URL } from './site';

const SHELL = readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
const ORIGIN = 'https://sample-preview.vercel.app';

const VOTE = {
  external_id: 'V-420',
  voted_at: '2026-03-15',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['PSD', 'PS'],
  parties_against: ['CH'],
  parties_abstain: [],
  initiatives: { number: '123/XVII', type: 'Projeto de Lei', title: 'Regime de exemplo' },
};

function backend(tables: Record<string, unknown>): ShareBackend {
  return {
    supabaseUrl: 'https://sample-project.supabase.co',
    supabaseKey: 'sample-public-key',
    fetch: vi.fn(async (input: RequestInfo | URL) => {
      const table = new URL(String(input)).pathname.replace('/rest/v1/', '');
      return table in tables
        ? new Response(JSON.stringify(tables[table]), { status: 200 })
        : new Response('{}', { status: 500 });
    }) as unknown as typeof fetch,
  };
}

function get(pathAndQuery: string, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}${pathAndQuery}`, { headers });
}

const loadShell = async () => SHELL;

describe('handleShare', () => {
  it('answers a vote address with the app and the tags of that vote', async () => {
    const response = await handleShare(get('/api/share?path=/votacoes/V-420'), {
      backend: backend({ party_votes: [VOTE] }),
      loadShell,
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe(CACHE_FOUND);
    expect(html).toContain('<title>Regime de exemplo | Debaixo d&#39;olho</title>');
    expect(html).toContain(
      'content="Projeto de Lei 123/XVII — Aprovado a 15/03/2026. A favor: PSD, PS. Contra: CH."'
    );
    expect(html).toContain(
      `<link data-rh="true" rel="canonical" href="${BASE_URL}/votacoes/V-420" />`
    );
    expect(html).toContain(`property="og:image" content="${ORIGIN}/og/votacoes/V-420"`);
    // The same app for a person and for a crawler.
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('<script type="module" src="/src/main.tsx"></script>');
  });

  it('caches at the CDN and serves stale while it fetches again', () => {
    for (const header of [CACHE_FOUND, CACHE_FALLBACK]) {
      expect(header).toMatch(/\bs-maxage=\d+/);
      expect(header).toMatch(/\bstale-while-revalidate=\d+/);
      expect(header).toMatch(/\bpublic\b/);
    }
  });

  it('answers a list page with its fixed text', async () => {
    const response = await handleShare(get('/api/share?path=/votacoes'), {
      backend: backend({}),
      loadShell,
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain('<title>Votações | Debaixo d&#39;olho</title>');
    expect(html).toContain(`property="og:image" content="${ORIGIN}/og/votacoes"`);
    expect(html).toContain('<div id="root"></div>');
  });

  it.each([
    [
      'an identifier that is not in the database',
      '/api/share?path=/votacoes/V-999',
      { party_votes: [] },
    ],
    ['a lookup that fails', '/api/share?path=/votacoes/V-420', {}],
    ['an identifier that is not valid', '/api/share?path=/votacoes/a,b)', { party_votes: [VOTE] }],
    ['a page without a preview of its own', '/api/share?path=/nao-existe', { party_votes: [VOTE] }],
    ['a request without a path', '/api/share', { party_votes: [VOTE] }],
  ])('answers %s with the untouched app and 200', async (_name, address, tables) => {
    const response = await handleShare(get(address), { backend: backend(tables), loadShell });

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(CACHE_FALLBACK);
    expect(await response.text()).toBe(SHELL);
  });

  it('answers with the untouched app when the database is not configured', async () => {
    const response = await handleShare(get('/api/share?path=/votacoes/V-420'), {
      backend: {
        supabaseUrl: undefined,
        supabaseKey: undefined,
        fetch: vi.fn() as unknown as typeof fetch,
      },
      loadShell,
    });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(SHELL);
  });

  it('answers with the untouched app when the lookup throws', async () => {
    const response = await handleShare(get('/api/share?path=/votacoes/V-420'), {
      backend: {
        supabaseUrl: 'not an address',
        supabaseKey: 'sample-public-key',
        fetch: vi.fn() as unknown as typeof fetch,
      },
      loadShell,
    });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(SHELL);
  });

  it('writes a hostile title from the database as text, never as markup', async () => {
    const response = await handleShare(get('/api/share?path=/votacoes/V-420'), {
      backend: backend({
        party_votes: [
          {
            ...VOTE,
            parties_favor: ['"><script>alert(2)</script>'],
            initiatives: {
              number: '1',
              type: '<b>Tipo</b>',
              title: '</title></head><script>alert(1)</script>',
            },
          },
        ],
      }),
      loadShell,
    });
    const html = await response.text();

    expect(html.match(/<script\b/g)).toHaveLength(1);
    expect(html.match(/<\/head>/g)).toHaveLength(1);
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;/title&gt;&lt;/head&gt;&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('refuses a method that is not a read', async () => {
    const response = await handleShare(
      new Request(`${ORIGIN}/api/share?path=/votacoes`, { method: 'POST' }),
      { backend: backend({}), loadShell }
    );

    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET, HEAD');
  });

  it('says so, without caching, when the app itself cannot be read', async () => {
    const response = await handleShare(get('/api/share?path=/votacoes'), {
      backend: backend({}),
      loadShell: async () => {
        throw new Error('missing');
      },
    });

    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.text()).toContain('Não foi possível carregar a página.');
  });
});

describe('requestedRoute', () => {
  it('reads the path the rewrite passes on', () => {
    expect(requestedRoute(get('/api/og?path=/diplomas/D-900'))).toEqual({
      kind: 'diploma',
      id: 'D-900',
    });
  });

  it('falls back to the address of the request, with or without /og', () => {
    expect(requestedRoute(get('/votacoes/V-420'))).toEqual({ kind: 'vote', id: 'V-420' });
    expect(requestedRoute(get('/og/votacoes/V-420'))).toEqual({ kind: 'vote', id: 'V-420' });
    expect(requestedRoute(get('/api/share'))).toBeNull();
  });
});

describe('imageOrigin', () => {
  it('uses the deployment that answered when it is one of the project hosts', () => {
    expect(imageOrigin(get('/'))).toBe(ORIGIN);
    expect(imageOrigin(get('/', { 'x-forwarded-host': 'other-preview.vercel.app' }))).toBe(
      'https://other-preview.vercel.app'
    );
    expect(imageOrigin(new Request('http://localhost:4173/votacoes'))).toBe(
      'http://localhost:4173'
    );
  });

  it('does not copy a host it does not know into the page', () => {
    for (const host of [
      'example.com',
      'vercel.app.example.com',
      'a.b.vercel.app',
      'x.vercel.app"><script>',
      'x.vercel.app/path',
      '',
    ]) {
      expect(imageOrigin(get('/', { 'x-forwarded-host': host })), host).toBe(BASE_URL);
    }
    expect(imageOrigin(new Request('https://example.com/votacoes'))).toBe(BASE_URL);
  });
});

describe('loadCard', () => {
  it('gives the image the same facts as the page, and the day of the data', async () => {
    const card = await loadCard(
      get('/api/og?path=/votacoes/V-420'),
      backend({
        party_votes: [VOTE],
        sync_state: [{ last_synced_at: '2026-12-29T06:10:00+00:00' }],
      })
    );

    expect(card?.preview.title).toBe('Regime de exemplo');
    expect(card?.dataDate).toBe('2026-12-29T06:10:00+00:00');
  });

  it('still gives the facts when the day of the data is not known', async () => {
    const card = await loadCard(
      get('/api/og?path=/votacoes/V-420'),
      backend({ party_votes: [VOTE] })
    );

    expect(card?.preview.title).toBe('Regime de exemplo');
    expect(card?.dataDate).toBeNull();
  });

  it('is null for an unknown identifier and for a path that is not valid', async () => {
    expect(
      await loadCard(get('/api/og?path=/votacoes/V-999'), backend({ party_votes: [] }))
    ).toBeNull();
    expect(await loadCard(get('/api/og?path=/x'), backend({ party_votes: [VOTE] }))).toBeNull();
  });
});
