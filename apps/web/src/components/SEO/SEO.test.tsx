import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { afterEach, describe, expect, it } from 'vitest';
import { injectHead } from '@/lib/share/html';
import { STATIC_PAGES, votePreview } from '@/lib/share/previews';
import { BASE_URL } from '@/lib/share/site';
import { SEO } from './SEO';

const SHELL = readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');

const VOTE = votePreview({
  external_id: 'V-420',
  voted_at: '2026-03-15',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['PSD', 'PS'],
  parties_against: ['CH'],
  parties_abstain: [],
  initiatives: { number: '123/XVII', type: 'Projeto de Lei', title: 'Regime de exemplo' },
});

/** The head of a document, as the server sends it for a page. */
function serverHead(html: string): string {
  return /<head>([\s\S]*)<\/head>/.exec(html)?.[1] ?? '';
}

function content(selector: string): string | null | undefined {
  const element = document.head.querySelector(selector);
  return element?.getAttribute('content') ?? element?.getAttribute('href');
}

const TAGS = [
  'meta[name="description"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[property="og:image"]',
  'meta[property="og:url"]',
  'meta[property="og:type"]',
  'meta[name="twitter:card"]',
  'meta[name="twitter:title"]',
  'meta[name="twitter:description"]',
  'meta[name="twitter:image"]',
  'link[rel="canonical"]',
];

afterEach(() => {
  document.head.innerHTML = '';
});

describe('SEO', () => {
  it('points a page with a preview of its own to the image the server draws', async () => {
    render(
      <HelmetProvider>
        <SEO title="Votações" description="Texto" url="/votacoes/V-420" />
      </HelmetProvider>
    );

    await waitFor(() =>
      expect(content('meta[property="og:image"]')).toBe(`${BASE_URL}/og/votacoes/V-420`)
    );
    expect(content('meta[name="twitter:image"]')).toBe(`${BASE_URL}/og/votacoes/V-420`);
  });

  it('keeps the generic image for a page without a preview of its own', async () => {
    render(
      <HelmetProvider>
        <SEO title="Outra" url="/nao-existe" />
      </HelmetProvider>
    );

    await waitFor(() =>
      expect(content('meta[property="og:image"]')).toBe(`${BASE_URL}/og-image.png`)
    );
  });

  it('writes the same tags as the server, and replaces them instead of adding a second set', async () => {
    document.head.innerHTML = serverHead(injectHead(SHELL, VOTE));
    const fromServer = Object.fromEntries(TAGS.map((tag) => [tag, content(tag)]));
    const titleFromServer = document.head.querySelector('title')?.textContent;

    render(
      <HelmetProvider>
        <SEO title={VOTE.title} description={VOTE.description} url={VOTE.path} />
      </HelmetProvider>
    );

    // A tag only the client writes shows that the component has run.
    await waitFor(() =>
      expect(document.title).toBe("Votação de 15/03/2026 — Regime de exemplo | Debaixo d'olho")
    );
    await waitFor(() =>
      expect(document.head.querySelectorAll('meta[property="og:site_name"]')).toHaveLength(1)
    );

    for (const tag of TAGS) {
      expect(document.head.querySelectorAll(tag), tag).toHaveLength(1);
      expect(content(tag), tag).toBe(fromServer[tag]);
    }
    expect(document.head.querySelectorAll('title')).toHaveLength(1);
    expect(document.title).toBe(titleFromServer);
  });

  it('writes the same text as the server for a list page', async () => {
    document.head.innerHTML = serverHead(
      injectHead(SHELL, {
        ...STATIC_PAGES['/votacoes'],
        path: '/votacoes',
        image: '/og/votacoes',
        type: 'website',
        card: { section: '', title: '', facts: [] },
      })
    );
    const fromServer = Object.fromEntries(TAGS.map((tag) => [tag, content(tag)]));

    render(
      <HelmetProvider>
        <SEO {...STATIC_PAGES['/votacoes']} url="/votacoes" />
      </HelmetProvider>
    );

    await waitFor(() => expect(document.title).toBe("Votações | Debaixo d'olho"));
    for (const tag of TAGS) {
      expect(document.head.querySelectorAll(tag), tag).toHaveLength(1);
      expect(content(tag), tag).toBe(fromServer[tag]);
    }
  });

  it('matches the server shortened title when the official initiative name is long', async () => {
    const longVote = votePreview({
      external_id: 'V-999',
      voted_at: '2026-03-15',
      result: 'approved',
      is_unanimous: false,
      parties_favor: ['PSD'],
      parties_against: ['PS'],
      parties_abstain: [],
      initiatives: {
        number: '123/XVII',
        type: 'Projeto de Lei',
        title:
          'Estabelece medidas extraordinárias de proteção dos consumidores nos contratos de fornecimento de serviços essenciais',
      },
    });
    document.head.innerHTML = serverHead(injectHead(SHELL, longVote));
    const titleFromServer = document.head.querySelector('title')?.textContent ?? '';

    render(
      <HelmetProvider>
        <SEO title={longVote.title} description={longVote.description} url={longVote.path} />
      </HelmetProvider>
    );

    await waitFor(() => expect(document.title).toBe(titleFromServer));
    const beforeSite = document.title.replace(/ \| Debaixo d'olho$/, '');
    expect(beforeSite.length).toBeLessThanOrEqual(60);
    expect(beforeSite.endsWith('…')).toBe(true);
  });
});
