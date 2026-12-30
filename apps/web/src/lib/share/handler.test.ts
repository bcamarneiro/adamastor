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
const DEPUTY_ID = '11111111-2222-4333-8444-555555555555';

const VOTE = {
  external_id: 'V-420',
  voted_at: '2026-03-15',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['PSD', 'PS'],
  parties_against: ['CH'],
  parties_abstain: [],
  initiatives: {
    external_id: '300123',
    number: '123/XVII',
    type: 'Projeto de Lei',
    title: 'Regime de exemplo',
  },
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
  it('answers a vote address with head tags, JSON-LD, semantic summary, and the app boot script', async () => {
    const response = await handleShare(get('/api/share?path=/votacoes/V-420'), {
      backend: backend({
        party_votes: [VOTE],
        sync_state: [{ last_synced_at: '2026-03-16T07:00:00+00:00' }],
      }),
      loadShell,
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe(CACHE_FOUND);
    expect(html).toContain(
      '<title>Votação de 15/03/2026 — Regime de exemplo | Debaixo d&#39;olho</title>'
    );
    expect(html).toContain(
      'content="Projeto de Lei 123/XVII — Aprovado a 15/03/2026. A favor: PSD, PS. Contra: CH."'
    );
    expect(html).toContain(
      `<link data-rh="true" rel="canonical" href="${BASE_URL}/votacoes/V-420" />`
    );
    expect(html).toContain(`property="og:image" content="${ORIGIN}/og/votacoes/V-420"`);
    // Semantic summary inside #root for crawlers and no-JS readers, replaced when React boots.
    expect(html).toMatch(
      /<div id="root"><div[^>]*><a [^>]*href="#conteudo">[^<]*<\/a><header[\s\S]*<main/
    );
    expect(html).toMatch(/<h1 class="[^"]+">Regime de exemplo<\/h1>/);
    expect(html).toContain('DetalheIniciativa.aspx?BID=300123');
    expect(html).toContain('16/03/2026');
    expect(html).toContain('type="application/ld+json"');
    expect(html).toContain('BreadcrumbList');
    expect(html).toContain('<script type="module" src="/src/main.tsx"></script>');
  });

  it('caches at the CDN and serves stale while it fetches again', () => {
    for (const header of [CACHE_FOUND, CACHE_FALLBACK]) {
      expect(header).toMatch(/\bs-maxage=\d+/);
      expect(header).toMatch(/\bstale-while-revalidate=\d+/);
      expect(header).toMatch(/\bpublic\b/);
    }
  });

  it('answers the home page and list pages with their semantic summary and JSON-LD', async () => {
    const homeRes = await handleShare(get('/api/share?path=/'), {
      backend: backend({ sync_state: [{ last_synced_at: '2026-03-16T07:00:00+00:00' }] }),
      loadShell,
    });
    const homeHtml = await homeRes.text();
    expect(homeRes.status).toBe(200);
    expect(homeHtml).toContain('O Parlamento debaixo d&#39;olho');
    expect(homeHtml).toMatch(
      /<div id="root"><div[^>]*><a [^>]*href="#conteudo">[^<]*<\/a><header[\s\S]*<main/
    );

    const dadosRes = await handleShare(get('/api/share?path=/dados'), {
      backend: backend({ sync_state: [{ last_synced_at: '2026-03-16T07:00:00+00:00' }] }),
      loadShell,
    });
    const dadosHtml = await dadosRes.text();
    expect(dadosRes.status).toBe(200);
    expect(dadosHtml).toContain('<title>Estado dos dados | Debaixo d&#39;olho</title>');
    expect(dadosHtml).toContain('"@type":"Dataset"');
    expect(dadosHtml).toMatch(
      /<div id="root"><div[^>]*><a [^>]*href="#conteudo">[^<]*<\/a><header[\s\S]*<main/
    );
  });

  it.each([
    ['a vote that does not exist', '/api/share?path=/votacoes/99999999', { party_votes: [] }],
    ['a diploma that does not exist', '/api/share?path=/diplomas/99999999', { diplomas: [] }],
    ['a petition that does not exist', '/api/share?path=/peticoes/99999999', { petitions: [] }],
    [
      'a deputy uuid that does not exist',
      `/api/share?path=/deputado/${DEPUTY_ID}`,
      { deputy_details: [] },
    ],
    ['a non-uuid deputy id', '/api/share?path=/deputado/123', { deputy_details: [] }],
    ['a party that does not exist', '/api/share?path=/partidos/inexistente', { party_stats: [] }],
    ['a party wildcard slug', '/api/share?path=/partidos/p_', { party_stats: [] }],
    ['a district that does not exist', '/api/share?path=/distrito/inexistente', { districts: [] }],
    ['an unknown theme', '/api/share?path=/temas/inexistente', {}],
    ['an identifier that is not valid', '/api/share?path=/votacoes/a,b)', { party_votes: [VOTE] }],
    ['an unknown page path', '/api/share?path=/nao-existe', { party_votes: [VOTE] }],
    ['a request without a path', '/api/share', { party_votes: [VOTE] }],
  ])('answers %s with 404 and the app shell', async (_name, address, tables) => {
    const response = await handleShare(get(address), { backend: backend(tables), loadShell });
    const html = await response.text();

    expect(response.status).toBe(404);
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe(CACHE_FALLBACK);
    expect(html).toContain('<meta data-rh="true" name="robots" content="noindex" />');
    expect(html).toContain('Página não encontrada');
    expect(html).toContain('<script type="module" src="/src/main.tsx"></script>');
  });

  it('never answers 404 when the database is unreachable, unconfigured, or throws', async () => {
    // Database returns 500
    const dbError = await handleShare(get('/api/share?path=/votacoes/V-420'), {
      backend: backend({}),
      loadShell,
    });
    expect(dbError.status).toBe(200);
    expect(dbError.headers.get('Cache-Control')).toBe(CACHE_FALLBACK);
    expect(await dbError.text()).toBe(SHELL);

    // Database not configured
    const unconfigured = await handleShare(get('/api/share?path=/votacoes/V-420'), {
      backend: {
        supabaseUrl: undefined,
        supabaseKey: undefined,
        fetch: vi.fn() as unknown as typeof fetch,
      },
      loadShell,
    });
    expect(unconfigured.status).toBe(200);
    expect(await unconfigured.text()).toBe(SHELL);

    // Network failure / invalid URL
    const thrown = await handleShare(get('/api/share?path=/votacoes/V-420'), {
      backend: {
        supabaseUrl: 'not an address',
        supabaseKey: 'sample-public-key',
        fetch: vi.fn() as unknown as typeof fetch,
      },
      loadShell,
    });
    expect(thrown.status).toBe(200);
    expect(await thrown.text()).toBe(SHELL);
  });

  it('writes a hostile title from the database as escaped text in head, JSON-LD and body', async () => {
    const response = await handleShare(get('/api/share?path=/votacoes/V-420'), {
      backend: backend({
        party_votes: [
          {
            ...VOTE,
            parties_favor: ['"><script>alert(2)</script>'],
            initiatives: {
              external_id: '300123',
              number: '1',
              type: '<b>Tipo</b>',
              title: '</title></head></script><script>alert(1)</script>',
            },
          },
        ],
      }),
      loadShell,
    });
    const html = await response.text();

    // Only the app module script and valid JSON-LD script blocks may exist.
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
    expect(scripts.length).toBeGreaterThanOrEqual(2);
    for (const [, attrs, body] of scripts) {
      if (attrs.includes('type="module"')) {
        expect(attrs).toContain('src="/src/main.tsx"');
      } else {
        expect(attrs).toContain('type="application/ld+json"');
        expect(() => JSON.parse(body)).not.toThrow();
      }
    }
    expect(html.match(/<\/head>/g)).toHaveLength(1);
    expect(html).not.toContain('<b>');
    expect(html).not.toContain('<script>alert(');
    expect(html).toContain(
      '&lt;/title&gt;&lt;/head&gt;&lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt;'
    );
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
    expect(requestedRoute(get('/api/share?path=/'))).toEqual({ kind: 'home' });
  });

  it('falls back to the address of the request, with or without /og', () => {
    expect(requestedRoute(get('/votacoes/V-420'))).toEqual({ kind: 'vote', id: 'V-420' });
    expect(requestedRoute(get('/og/votacoes/V-420'))).toEqual({ kind: 'vote', id: 'V-420' });
    expect(requestedRoute(get('/api/share'))).toBeNull();
  });

  it('passes a validated ?semana= parameter on /semana/:slug and ignores invalid params or postcodes', () => {
    expect(requestedRoute(get('/api/share?path=/semana/lisboa&semana=2026-W51&cp=1000'))).toEqual({
      kind: 'week',
      id: 'lisboa',
      week: '2026-W51',
    });
    expect(requestedRoute(get('/api/og?path=/semana/lisboa&semana=2025-W53'))).toEqual({
      kind: 'week',
      id: 'lisboa',
    });
    expect(requestedRoute(get('/api/share?path=/semana&cp=1000'))).toEqual({
      kind: 'static',
      path: '/semana',
    });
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

    expect(card?.preview.title).toBe('Votação de 15/03/2026 — Regime de exemplo');
    expect(card?.dataDate).toBe('2026-12-29T06:10:00+00:00');
  });

  it('still gives the facts when the day of the data is not known', async () => {
    const card = await loadCard(
      get('/api/og?path=/votacoes/V-420'),
      backend({ party_votes: [VOTE] })
    );

    expect(card?.preview.title).toBe('Votação de 15/03/2026 — Regime de exemplo');
    expect(card?.dataDate).toBeNull();
  });

  it('is null for the home page, an unknown identifier, and an invalid path', async () => {
    expect(await loadCard(get('/api/og?path=/'), backend({}))).toBeNull();
    expect(
      await loadCard(get('/api/og?path=/votacoes/V-999'), backend({ party_votes: [] }))
    ).toBeNull();
    expect(await loadCard(get('/api/og?path=/x'), backend({ party_votes: [VOTE] }))).toBeNull();
  });

  it('builds a WhatsApp preview card for /semana/:slug with optional validated week and never echoes postcodes', async () => {
    const districtBackend = backend({
      districts: [{ name: 'Lisboa', slug: 'lisboa', deputy_count: 48 }],
      sync_state: [{ last_synced_at: '2026-12-29T06:10:00+00:00' }],
    });

    const card = await loadCard(
      get('/api/og?path=/semana/lisboa&semana=2026-W51&cp=1000-001'),
      districtBackend
    );
    expect(card?.preview.title).toBe('A tua semana — Lisboa (14 a 20 de dezembro de 2026)');
    expect(card?.preview.description).toContain('Lisboa');
    expect(card?.preview.description).not.toContain('1000');
    expect(card?.preview.image).toBe('/og/semana/lisboa?semana=2026-W51');
    expect(card?.preview.card.facts).toEqual([
      { label: 'Semana', value: '14 a 20 de dezembro de 2026' },
      { label: 'Círculo eleitoral', value: 'Lisboa' },
      { label: 'Deputados eleitos', value: '48' },
    ]);

    const response = await handleShare(
      get('/api/share?path=/semana/lisboa&semana=2026-W51&cp=1000-001'),
      { backend: districtBackend, loadShell: async () => SHELL }
    );
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain('A tua semana — Lisboa (14 a 20 de dezembro de 2026)');
    expect(html).toContain('/og/semana/lisboa?semana=2026-W51');
    expect(html).not.toContain('1000-001');

    const missing = await handleShare(get('/api/share?path=/semana/nao-existe'), {
      backend: backend({ districts: [] }),
      loadShell: async () => SHELL,
    });
    expect(missing.status).toBe(404);
  });

  it('gives a vote and its initiative distinct shortened titles while keeping the full name in h1 and JSON-LD', async () => {
    const LONG_NAME =
      'Estabelece medidas extraordinárias de transparência e simplificação nos procedimentos administrativos da administração central e local';
    const longVote = {
      ...VOTE,
      initiatives: {
        external_id: '300123',
        number: '123/XVII',
        type: 'Projeto de Lei',
        title: LONG_NAME,
      },
    };
    const longInitiative = {
      external_id: '300123',
      title: LONG_NAME,
      number: '123/XVII',
      type: 'J',
      type_desc: 'Projeto de Lei',
      status: 'Aprovado',
      submitted_at: '2026-02-01',
      legislature: 17,
      source_url: null,
    };
    const tables = {
      party_votes: [longVote],
      initiatives: [longInitiative],
      sync_state: [{ last_synced_at: '2026-03-16T07:00:00+00:00' }],
    };

    const [voteRes, initRes] = await Promise.all([
      handleShare(get('/api/share?path=/votacoes/V-420'), {
        backend: backend(tables),
        loadShell,
      }),
      handleShare(get('/api/share?path=/initiatives/300123/details'), {
        backend: backend(tables),
        loadShell,
      }),
    ]);
    const voteHtml = await voteRes.text();
    const initHtml = await initRes.text();

    const extractTitle = (doc: string) => /<title>([^<]+)<\/title>/.exec(doc)?.[1] ?? '';
    const voteTitle = extractTitle(voteHtml).replace(/ \| Debaixo d&#39;olho$/, '');
    const initTitle = extractTitle(initHtml).replace(/ \| Debaixo d&#39;olho$/, '');

    // Distinct, identifier first, shortened at a word boundary to <= 60 chars with ellipsis.
    expect(voteTitle).not.toBe(initTitle);
    expect(voteTitle.startsWith('Votação de 15/03/2026 — ')).toBe(true);
    expect(initTitle.startsWith('Projeto de Lei n.º 123/XVII — ')).toBe(true);
    for (const part of [voteTitle, initTitle]) {
      expect(part.length).toBeLessThanOrEqual(60);
      expect(part.endsWith('…')).toBe(true);
      // Cut at a word boundary: the prefix before "…" is an exact word prefix of the full text.
      const stem = part.slice(0, -1);
      const after = stem.split(' — ')[1] ?? '';
      expect(LONG_NAME.startsWith(after)).toBe(true);
      expect(LONG_NAME[after.length]).toBe(' ');
    }

    // Never says or implies who won in the title.
    expect(voteTitle).not.toMatch(/aprovad|rejeitad|venceu|ganhou/i);

    // Full official name stays whole in h1 and structured data on both pages.
    expect(voteHtml).toContain(`>${LONG_NAME}</h1>`);
    expect(initHtml).toContain(`>${LONG_NAME}</h1>`);
    expect(voteHtml).toContain(JSON.stringify(LONG_NAME));
    expect(initHtml).toContain(JSON.stringify(LONG_NAME));
  });
});
