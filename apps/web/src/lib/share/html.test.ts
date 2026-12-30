import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildHeadTags,
  DESCRIPTION_MAX,
  escapeHtml,
  injectHead,
  injectNotFound,
  injectPage,
  injectRootHtml,
  truncate,
} from './html';
import { initiativePreview, type SharePreview, votePreview } from './previews';
import { BASE_URL, fullTitle, TITLE_MAX } from './site';

/** The app's real index.html, as the build receives it. */
const SHELL = readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');

function preview(overrides: Partial<SharePreview> = {}): SharePreview {
  return {
    title: 'Regime de exemplo',
    description: 'Projeto de Lei 123/XVII — Aprovado a 15/03/2026. A favor: PSD, PS. Contra: CH.',
    path: '/votacoes/V-420',
    image: '/og/votacoes/V-420',
    type: 'website',
    card: { section: 'Votação', title: 'Regime de exemplo', facts: [] },
    ...overrides,
  };
}

const HOSTILE = `</title><script>alert("x")</script><img src=x onerror='y'> & "aspas"`;

describe('escapeHtml', () => {
  it('escapes the five characters that end text or an attribute', () => {
    expect(escapeHtml(`<a href="x" title='y'>Tom & Jerry</a>`)).toBe(
      '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;Tom &amp; Jerry&lt;/a&gt;'
    );
  });

  it('escapes an ampersand that already looks like an entity', () => {
    expect(escapeHtml('&lt;script&gt;')).toBe('&amp;lt;script&amp;gt;');
  });

  it('turns control characters and line separators into a space', () => {
    expect(escapeHtml('um\u0000dois\r\ntrês\u2028quatro')).toBe('um dois três quatro');
  });
});

describe('truncate', () => {
  it('leaves a short text alone and collapses white space', () => {
    expect(truncate('  um   dois \n três ', 50)).toBe('um dois três');
  });

  it('cuts at a word and adds an ellipsis, within the limit', () => {
    const cut = truncate('palavra '.repeat(100), 60);
    expect(cut.length).toBeLessThanOrEqual(60);
    expect(cut.endsWith('palavra…')).toBe(true);
  });

  it('shortens long titles in fullTitle at a word boundary to at most TITLE_MAX before the site name', () => {
    const long =
      'Projeto de Lei n.º 123/XVII — Altera o regime jurídico da mobilidade sustentável nas áreas metropolitanas';
    const rendered = fullTitle(long);
    const beforeSite = rendered.replace(/ \| Debaixo d'olho$/, '');
    expect(beforeSite.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(beforeSite.endsWith('…')).toBe(true);
    const stem = beforeSite.slice(0, -1);
    expect(long.startsWith(stem)).toBe(true);
    expect(long[stem.length]).toBe(' ');
  });

  it('gives distinct titles to a vote and its initiative even when optional metadata is missing', () => {
    const baseInitiative = {
      external_id: '300123',
      title: 'Altera o regime de arrendamento urbano',
      number: null,
      type: null,
      type_desc: null,
      status: null,
      submitted_at: null,
    };
    const undatedVote = votePreview({
      external_id: 'V-1',
      voted_at: null,
      result: 'approved',
      is_unanimous: false,
      parties_favor: ['PS'],
      parties_against: [],
      parties_abstain: [],
      initiatives: {
        external_id: '300123',
        number: null,
        type: null,
        title: baseInitiative.title,
      },
    });
    const init = initiativePreview(baseInitiative);

    expect(fullTitle(undatedVote.title)).not.toBe(fullTitle(init.title));
    expect(undatedVote.title).toBe('Votação — Altera o regime de arrendamento urbano');
    expect(init.title).toBe('Altera o regime de arrendamento urbano');
  });
});

describe('buildHeadTags', () => {
  it('writes the title, sentence, canonical address and image of the page', () => {
    const tags = buildHeadTags(preview());

    expect(tags).toContain('<title>Regime de exemplo | Debaixo d&#39;olho</title>');
    expect(tags).toContain(
      '<meta data-rh="true" name="description" content="Projeto de Lei 123/XVII — Aprovado a 15/03/2026. A favor: PSD, PS. Contra: CH." />'
    );
    expect(tags).toContain(
      `<link data-rh="true" rel="canonical" href="${BASE_URL}/votacoes/V-420" />`
    );
    expect(tags).toContain(
      `<meta data-rh="true" property="og:url" content="${BASE_URL}/votacoes/V-420" />`
    );
    expect(tags).toContain(
      `<meta data-rh="true" property="og:image" content="${BASE_URL}/og/votacoes/V-420" />`
    );
    expect(tags).toContain('<meta property="og:image:width" content="1200" />');
    expect(tags).toContain('<meta property="og:image:height" content="630" />');
    expect(tags).toContain(
      '<meta data-rh="true" name="twitter:card" content="summary_large_image" />'
    );
    expect(tags).toContain(
      `<meta data-rh="true" name="twitter:image" content="${BASE_URL}/og/votacoes/V-420" />`
    );
    expect(tags).toContain('<meta data-rh="true" property="og:locale" content="pt_PT" />');
  });

  it('fetches the image from the deployment that answered, and keeps the canonical on the public site', () => {
    const tags = buildHeadTags(preview(), 'https://sample-preview.vercel.app');

    expect(tags).toContain('content="https://sample-preview.vercel.app/og/votacoes/V-420"');
    expect(tags).toContain(`rel="canonical" href="${BASE_URL}/votacoes/V-420"`);
  });

  it('escapes a hostile title and description everywhere they are written', () => {
    const tags = buildHeadTags(preview({ title: HOSTILE, description: HOSTILE }));

    expect(tags).not.toContain('<script');
    expect(tags).not.toContain('</title><');
    expect(tags).not.toContain('<img');
    expect(tags).not.toContain('"aspas"');
    expect(tags).not.toContain("onerror='y'");
    expect(tags.match(/<title>/g)).toHaveLength(1);
    expect(tags.match(/<\/title>/g)).toHaveLength(1);
    expect(tags).toContain('&lt;/title&gt;&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    // Every attribute is still closed by its own quote: no value holds a bare one.
    for (const [, value] of tags.matchAll(/(?:content|href)="([^"]*)"/g)) {
      expect(value).not.toMatch(/[<>]/);
    }
  });

  it('escapes a hostile path and image address', () => {
    const tags = buildHeadTags(
      preview({ path: '/votacoes/"><script>x</script>', image: '/og/"><script>x</script>' })
    );

    expect(tags).not.toContain('<script');
    expect(tags).not.toContain('"><');
  });

  it('shortens a very long sentence', () => {
    const tags = buildHeadTags(preview({ description: 'palavra '.repeat(200) }));
    const description = /name="description" content="([^"]*)"/.exec(tags)?.[1] ?? '';

    expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(description.endsWith('…')).toBe(true);
  });
});

describe('injectHead', () => {
  const html = injectHead(SHELL, preview());

  it('keeps the app root and the script that starts the app', () => {
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('<script type="module" src="/src/main.tsx"></script>');
  });

  it('changes nothing after the head', () => {
    const body = (document: string) => document.slice(document.search(/<\/head>/i));
    expect(body(html)).toBe(body(SHELL));
  });

  it('keeps the tags that are not about the page', () => {
    expect(html).toContain('<meta charset="UTF-8" />');
    expect(html).toContain('<meta name="viewport"');
    expect(html).toContain('<meta name="theme-color" content="#ffd91a" />');
    expect(html).toContain(
      '<link rel="icon" type="image/svg+xml" href="/debaixo-dolho-logo.svg" />'
    );
  });

  it('replaces the generic tags instead of adding a second set', () => {
    expect(html.match(/<title\b/g)).toHaveLength(1);
    expect(html.match(/name="description"/g)).toHaveLength(1);
    expect(html.match(/property="og:title"/g)).toHaveLength(1);
    expect(html.match(/property="og:image"/g)).toHaveLength(1);
    expect(html.match(/property="og:url"/g)).toHaveLength(1);
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html.match(/twitter:title/g)).toHaveLength(1);
    expect(html.match(/twitter:image"/g)).toHaveLength(1);
    expect(html).not.toContain('Acompanha os teus deputados');
    expect(html).not.toContain('og-image.png');
    expect(html).not.toContain('property="twitter:');
  });

  it('puts the tags inside the head', () => {
    const head = html.slice(0, html.search(/<\/head>/i));
    expect(head).toContain('<title>Regime de exemplo | Debaixo d&#39;olho</title>');
    expect(head).toContain('property="og:image"');
  });

  it('cannot be made to close the head or open a script by a hostile title', () => {
    const hostile = injectHead(
      SHELL,
      preview({ title: `</head><body>${HOSTILE}`, description: HOSTILE })
    );

    expect(hostile.match(/<\/head>/g)).toHaveLength(1);
    expect(hostile.match(/<body>/g)).toHaveLength(1);
    expect(hostile.match(/<script\b/g)).toHaveLength(1);
    expect(hostile).toContain('<div id="root"></div>');
  });

  it('returns a document without a head as it came', () => {
    expect(injectHead('<p>sem cabeçalho</p>', preview())).toBe('<p>sem cabeçalho</p>');
  });
});

describe('injectRootHtml, injectPage and injectNotFound', () => {
  it('places summary HTML inside #root without corrupting $ replacement patterns', () => {
    const html = injectRootHtml(SHELL, '<main><h1>Custo $&amp; $&#39; $1</h1></main>');
    expect(html).toContain('<div id="root"><main><h1>Custo $&amp; $&#39; $1</h1></main></div>');
    expect(html).toContain('<script type="module" src="/src/main.tsx"></script>');
  });

  it('injects head tags, JSON-LD and body summary in injectPage', () => {
    const html = injectPage(SHELL, {
      preview: preview(),
      jsonLdHtml: '<script type="application/ld+json">{"@type":"BreadcrumbList"}</script>',
      bodyHtml: '<main><h1>Regime de exemplo</h1></main>',
    });
    expect(html).toContain(
      '<script type="application/ld+json">{"@type":"BreadcrumbList"}</script>'
    );
    expect(html).toContain('<div id="root"><main><h1>Regime de exemplo</h1></main></div>');
  });

  it('marks 404 pages noindex and keeps the app shell script intact', () => {
    const html = injectNotFound(SHELL, '<main><h1>Página não encontrada</h1></main>');
    expect(html).toContain('<title>Página não encontrada | Debaixo d&#39;olho</title>');
    expect(html).toContain('<meta data-rh="true" name="robots" content="noindex" />');
    expect(html).not.toContain('rel="canonical"');
    expect(html).toContain('<div id="root"><main><h1>Página não encontrada</h1></main></div>');
    expect(html).toContain('<script type="module" src="/src/main.tsx"></script>');
  });
});
