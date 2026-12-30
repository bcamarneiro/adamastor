import { describe, expect, it } from 'vitest';
import {
  type AtomEntry,
  type AtomFeed,
  computeEtag,
  escapeXml,
  formatHttpDate,
  isNotModified,
  MAX_ENTRIES,
  renderAtomFeed,
  safeHttpUrl,
  toAtomTimestamp,
} from './atom';

function parseXml(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  expect(parserError, parserError?.textContent ?? 'XML parse error').toBeNull();
  return doc;
}

function sampleEntry(index: number, overrides: Partial<AtomEntry> = {}): AtomEntry {
  return {
    id: `tag:debaixo-dolho.vercel.app,2026:votacao:V-${index}`,
    title: `Proposta de exemplo ${index}`,
    updated: `2026-03-${String((index % 28) + 1).padStart(2, '0')}T00:00:00Z`,
    pageUrl: `https://debaixo-dolho.vercel.app/votacoes/V-${index}`,
    officialUrl: `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${index}`,
    summary: `Votação a 15/03/2026: Aprovado — a favor: PA; contra: PB (posições por grupo parlamentar, XVII Legislatura; fonte: Assembleia da República).`,
    category: { term: 'votacao', label: 'Votação' },
    ...overrides,
  };
}

describe('escapeXml', () => {
  it('escapes all five XML special characters', () => {
    expect(escapeXml(`A & B <tag attr="1"> 'ok'`)).toBe(
      'A &amp; B &lt;tag attr=&quot;1&quot;&gt; &apos;ok&apos;'
    );
  });

  it('strips characters forbidden in XML 1.0 while keeping valid whitespace and accents', () => {
    const raw = `Linha 1\n\tLinha 2\r\u0000\u0008\u000b\u000c\u001f\ufffe\uffff Évora`;
    expect(escapeXml(raw)).toBe('Linha 1\n\tLinha 2\r Évora');
  });

  it('strips unpaired UTF-16 surrogates while preserving valid surrogate pairs', () => {
    const raw = `a\ud800b\udfffc\ud83d\udcc4`;
    expect(escapeXml(raw)).toBe('abc\ud83d\udcc4');
  });
});

describe('safeHttpUrl', () => {
  it('allows http and https URLs and rejects unsafe schemes', () => {
    const fallback = 'https://www.parlamento.pt/';
    expect(safeHttpUrl('https://www.parlamento.pt/a?b=1&c=2', fallback)).toBe(
      'https://www.parlamento.pt/a?b=1&c=2'
    );
    expect(safeHttpUrl('http://example.org/doc', fallback)).toBe('http://example.org/doc');
    expect(safeHttpUrl('javascript:alert(1)', fallback)).toBe(fallback);
    expect(safeHttpUrl('data:text/html,hi', fallback)).toBe(fallback);
    expect(safeHttpUrl('not a url', fallback)).toBe(fallback);
    expect(safeHttpUrl(null, fallback)).toBe(fallback);
  });
});

describe('toAtomTimestamp', () => {
  it('normalizes date-only strings and full ISO timestamps to UTC RFC 3339', () => {
    expect(toAtomTimestamp('2026-03-15')).toBe('2026-03-15T00:00:00Z');
    expect(toAtomTimestamp('2026-03-15T14:30:45.123+01:00')).toBe('2026-03-15T13:30:45Z');
    expect(toAtomTimestamp('2026-02-30')).toBeNull();
    expect(toAtomTimestamp('invalido')).toBeNull();
    expect(toAtomTimestamp(null)).toBeNull();
  });
});

describe('renderAtomFeed', () => {
  it('produces well-formed RFC 4287 Atom XML with required feed and entry elements', () => {
    const feed: AtomFeed = {
      id: 'https://debaixo-dolho.vercel.app/feeds/votacoes',
      title: "Votações em plenário — Debaixo d'olho",
      subtitle: 'Votações em plenário da XVII Legislatura. Fonte: Assembleia da República.',
      updated: '2026-03-15T00:00:00Z',
      selfUrl: 'https://debaixo-dolho.vercel.app/feeds/votacoes',
      alternateUrl: 'https://debaixo-dolho.vercel.app/votacoes',
      entries: [sampleEntry(1, { published: '2026-03-14T00:00:00Z' })],
    };

    const xml = renderAtomFeed(feed);
    expect(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>')).toBe(true);

    const doc = parseXml(xml);
    const root = doc.documentElement;
    expect(root.tagName).toBe('feed');
    expect(root.getAttribute('xmlns')).toBe('http://www.w3.org/2005/Atom');
    expect(root.getAttribute('xml:lang')).toBe('pt-PT');

    expect(root.querySelector(':scope > id')?.textContent).toBe(feed.id);
    expect(root.querySelector(':scope > title')?.textContent).toBe(feed.title);
    expect(root.querySelector(':scope > updated')?.textContent).toBe(feed.updated);
    expect(root.querySelector(':scope > author > name')?.textContent).toBe("Debaixo d'olho");
    expect(root.querySelector(':scope > link[rel="self"]')?.getAttribute('href')).toBe(
      feed.selfUrl
    );
    expect(root.querySelector(':scope > link[rel="alternate"]')?.getAttribute('href')).toBe(
      feed.alternateUrl
    );

    const entries = root.querySelectorAll(':scope > entry');
    expect(entries).toHaveLength(1);
    const entry = entries[0];
    expect(entry.querySelector('id')?.textContent).toBe(
      'tag:debaixo-dolho.vercel.app,2026:votacao:V-1'
    );
    expect(entry.querySelector('published')?.textContent).toBe('2026-03-14T00:00:00Z');
    expect(entry.querySelector('link[rel="alternate"]')?.getAttribute('href')).toBe(
      'https://debaixo-dolho.vercel.app/votacoes/V-1'
    );
    expect(entry.querySelector('link[rel="via"]')?.getAttribute('href')).toBe(
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=1'
    );
    expect(entry.querySelector('summary')?.getAttribute('type')).toBe('text');
  });

  it('escapes hostile characters in every text node and attribute', () => {
    const feed: AtomFeed = {
      id: 'https://debaixo-dolho.vercel.app/feeds/pesquisa?q=a&b=<c>',
      title: 'Pesquisa «<script> & "x"»',
      subtitle: "Subtítulo 'com' <xml> & \u0000 controlo",
      updated: '2026-03-15T00:00:00Z',
      selfUrl: 'https://debaixo-dolho.vercel.app/feeds/pesquisa?q=a&b=1',
      alternateUrl: 'https://debaixo-dolho.vercel.app/initiatives?q=a&b=1',
      entries: [
        sampleEntry(9, {
          title: 'Lei <1> & "2" \'3\' ]]>',
          summary: 'Resumo com <img src=x onerror=1> & \u0007 nulo.',
          officialUrl: 'https://www.parlamento.pt/doc?id=1&lang=pt',
        }),
      ],
    };

    const xml = renderAtomFeed(feed);
    expect(xml).not.toContain('<script>');
    expect(xml).not.toContain('<img ');
    expect(xml).toContain('&lt;script&gt; &amp; &quot;x&quot;');

    const doc = parseXml(xml);
    expect(doc.querySelector('entry > title')?.textContent).toBe('Lei <1> & "2" \'3\' ]]>');
    expect(doc.querySelector('entry > summary')?.textContent).toBe(
      'Resumo com <img src=x onerror=1> &  nulo.'
    );
  });

  it('caps rendered entries at MAX_ENTRIES (50)', () => {
    const feed: AtomFeed = {
      id: 'https://debaixo-dolho.vercel.app/feeds/votacoes',
      title: 'Votações',
      subtitle: 'Subtítulo',
      updated: '2026-03-28T00:00:00Z',
      selfUrl: 'https://debaixo-dolho.vercel.app/feeds/votacoes',
      alternateUrl: 'https://debaixo-dolho.vercel.app/votacoes',
      entries: Array.from({ length: 75 }, (_, index) => sampleEntry(index + 1)),
    };

    const doc = parseXml(renderAtomFeed(feed));
    expect(doc.querySelectorAll('entry')).toHaveLength(MAX_ENTRIES);
    expect(MAX_ENTRIES).toBe(50);
  });
});

describe('ETag and conditional requests', () => {
  it('computes deterministic strong ETags and evaluates If-None-Match / If-Modified-Since', () => {
    const body = '<feed />';
    const etag = computeEtag(body);
    expect(etag).toMatch(/^"[A-Za-z0-9_-]{27}"$/);
    expect(computeEtag(body)).toBe(etag);
    expect(computeEtag('<feed>x</feed>')).not.toBe(etag);

    const lastModified = '2026-03-15T10:00:00Z';
    const httpDate = formatHttpDate(lastModified);
    expect(httpDate).toBe('Sun, 15 Mar 2026 10:00:00 GMT');

    expect(
      isNotModified(
        new Request('https://example.com', { headers: { 'If-None-Match': etag } }),
        etag,
        lastModified
      )
    ).toBe(true);
    expect(
      isNotModified(
        new Request('https://example.com', { headers: { 'If-None-Match': `W/${etag}` } }),
        etag,
        lastModified
      )
    ).toBe(true);
    expect(
      isNotModified(
        new Request('https://example.com', { headers: { 'If-None-Match': `"other", ${etag}` } }),
        etag,
        lastModified
      )
    ).toBe(true);
    expect(
      isNotModified(
        new Request('https://example.com', { headers: { 'If-None-Match': '*' } }),
        etag,
        lastModified
      )
    ).toBe(true);

    // Per RFC 9110, If-None-Match mismatch takes precedence over matching If-Modified-Since.
    expect(
      isNotModified(
        new Request('https://example.com', {
          headers: { 'If-None-Match': '"different"', 'If-Modified-Since': httpDate },
        }),
        etag,
        lastModified
      )
    ).toBe(false);

    expect(
      isNotModified(
        new Request('https://example.com', { headers: { 'If-Modified-Since': httpDate } }),
        etag,
        lastModified
      )
    ).toBe(true);
    expect(
      isNotModified(
        new Request('https://example.com', {
          headers: { 'If-Modified-Since': 'Sat, 14 Mar 2026 23:59:59 GMT' },
        }),
        etag,
        lastModified
      )
    ).toBe(false);
  });
});
