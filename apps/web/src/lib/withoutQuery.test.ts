import { describe, expect, it } from 'vitest';
import { scrub, withoutQuery } from './withoutQuery';

describe('withoutQuery', () => {
  it('keeps the page and drops what was searched for', () => {
    expect(withoutQuery('https://site.pt/votacoes?q=aborto&desde=2026-12-20')).toBe(
      'https://site.pt/votacoes'
    );
    expect(withoutQuery('/votacoes?q=aborto#fim')).toBe('/votacoes');
    expect(withoutQuery('/?q=aborto')).toBe('/');
    expect(withoutQuery('https://site.pt/deputado/ana')).toBe('https://site.pt/deputado/ana');
  });

  it('works in the middle of a sentence', () => {
    expect(withoutQuery('GET https://bd.co/rest/v1/votes?title=imatch.x failed. Porquê?')).toBe(
      'GET https://bd.co/rest/v1/votes failed. Porquê?'
    );
  });
});

describe('scrub', () => {
  it('leaves no trace of the search in an error report', () => {
    const url = 'https://site.pt/votacoes?q=aborto';
    const report = {
      message: 'falhou',
      timestamp: 12,
      request: { url, query_string: 'q=aborto', headers: { Referer: url } },
      breadcrumbs: [
        { category: 'navigation', data: { from: '/', to: '/votacoes?q=aborto' } },
        { category: 'fetch', data: { url: 'https://bd.co/rest?t=aborto', status_code: 500 } },
      ],
      contexts: { trace: { data: { 'http.query': '?t=aborto', 'url.full': url } } },
      spans: [{ description: 'GET https://bd.co/rest?t=aborto' }],
    };
    const clean = scrub(report);
    expect(JSON.stringify(clean)).not.toContain('aborto');
    expect(clean.message).toBe('falhou');
    expect(clean.timestamp).toBe(12);
    expect(clean.breadcrumbs[1].data.status_code).toBe(500);
  });

  it('ends on a report that contains itself', () => {
    const report: Record<string, unknown> = { url: '/a?b=c' };
    report.self = report;
    expect(scrub(report).url).toBe('/a');
  });
});
