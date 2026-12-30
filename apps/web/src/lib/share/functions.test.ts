import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import og from '../../../api/og';
import { CACHE_FALLBACK, CACHE_FOUND } from './handler';

/**
 * The image function itself, with the database answered by a mock. The picture is
 * really drawn, so this also checks that the card is something `@vercel/og` accepts.
 */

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

function answerWith(tables: Record<string, unknown>) {
  const realFetch = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      // Anything that is not the database (the image library's own files) is left alone.
      if (url.hostname !== 'sample-project.supabase.co') return realFetch(input, init);
      const table = url.pathname.replace('/rest/v1/', '');
      return table in tables
        ? new Response(JSON.stringify(tables[table]), { status: 200 })
        : new Response('{}', { status: 500 });
    })
  );
}

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://sample-project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sample-public-key');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('image function', () => {
  it('draws a 1200 × 630 PNG for a vote, cached at the CDN', async () => {
    answerWith({
      party_votes: [VOTE],
      sync_state: [{ last_synced_at: '2026-12-29T06:10:00+00:00' }],
    });

    const response = await og.fetch(
      new Request('https://sample-preview.vercel.app/api/og?path=/votacoes/V-420')
    );
    const bytes = new Uint8Array(await response.arrayBuffer());
    const view = new DataView(bytes.buffer);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/png');
    expect(response.headers.get('Cache-Control')).toBe(CACHE_FOUND);
    expect(response.headers.get('Cache-Control')).not.toContain('immutable');
    // PNG signature, then the width and height of the IHDR chunk.
    expect([...bytes.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(view.getUint32(16)).toBe(1200);
    expect(view.getUint32(20)).toBe(630);
    // Light enough for a chat application to fetch.
    expect(bytes.byteLength).toBeLessThan(300_000);
  }, 20_000);

  it.each([
    ['an identifier that is not in the database', '/api/og?path=/votacoes/V-999'],
    ['an identifier that is not valid', '/api/og?path=/votacoes/a,b)'],
    ['a page without a preview of its own', '/api/og?path=/nao-existe'],
    ['a request without a path', '/api/og'],
  ])('sends %s to the generic image', async (_name, address) => {
    answerWith({ party_votes: [] });

    const response = await og.fetch(new Request(`https://sample-preview.vercel.app${address}`));

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/og-image.png');
    expect(response.headers.get('Cache-Control')).toBe(CACHE_FALLBACK);
  });

  it('sends a failed lookup to the generic image', async () => {
    answerWith({});

    const response = await og.fetch(
      new Request('https://sample-preview.vercel.app/api/og?path=/votacoes/V-420')
    );

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/og-image.png');
  });

  it('refuses a method that is not a read', async () => {
    const response = await og.fetch(
      new Request('https://sample-preview.vercel.app/api/og?path=/votacoes', { method: 'POST' })
    );

    expect(response.status).toBe(405);
  });
});
