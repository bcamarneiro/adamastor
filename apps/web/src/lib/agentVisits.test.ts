import { describe, expect, it } from 'vitest';
import vercelConfig from '../../vercel.json';
import {
  createAgentVisitPayload,
  identifyAgent,
  KNOWN_AGENTS,
  pageTypeForPath,
  scheduleAgentVisit,
} from './agentVisits';

describe('known agent identification', () => {
  it.each(KNOWN_AGENTS)('$name has its documented kind', ({ name, kind, token }) => {
    expect(
      identifyAgent(`Mozilla/5.0 (compatible; ${name}/1.0; +https://example.test/bot)`)
    ).toEqual({
      name,
      kind,
    });
    expect(token).toBeInstanceOf(RegExp);
  });

  it.each([
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',
    'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
  ])('does not identify ordinary browser %s', (userAgent) => {
    expect(identifyAgent(userAgent)).toBeNull();
  });
});

describe('agent visit payload', () => {
  it('sends only allowed fields and replaces private URL details with a route pattern', () => {
    const agent = identifyAgent('ChatGPT-User/1.0');
    if (!agent) throw new Error('ChatGPT-User should be known');
    const payload = createAgentVisitPayload(
      'phc_public_test',
      agent,
      new URL('https://debaixodolho.pt/votacoes/V-420?cp=1000-001&q=private')
    );

    expect(payload).toEqual({
      api_key: 'phc_public_test',
      event: 'agent_visit',
      properties: {
        distinct_id: 'agent:ChatGPT-User',
        agent: 'ChatGPT-User',
        kind: 'user_request',
        page_type: '/votacoes/:id',
        $host: 'debaixodolho.pt',
        $process_person_profile: false,
        $geoip_disable: true,
      },
    });
    expect(JSON.stringify(payload)).not.toContain('V-420');
    expect(JSON.stringify(payload)).not.toContain('1000-001');
    expect(JSON.stringify(payload)).not.toContain('private');
  });

  it('uses stable route labels for public special paths', () => {
    expect(pageTypeForPath('/api/mcp')).toBe('/api/mcp');
    expect(pageTypeForPath('/llms.txt')).toBe('/llms.txt');
    expect(pageTypeForPath('/robots.txt')).toBe('/robots.txt');
    expect(pageTypeForPath('/sitemaps/votacoes.xml')).toBe('/sitemaps/:kind.xml');
    expect(pageTypeForPath('/feeds/votacoes.atom')).toBe('/feeds/:path');
    expect(pageTypeForPath('/assets/site.css')).toBe('static');
    expect(pageTypeForPath('/images/portrait.webp')).toBe('static');
    expect(pageTypeForPath('/fonts/site.woff2')).toBe('static');
    expect(pageTypeForPath('/1000-001?cp=1000-001')).toBe('other');
    expect(pageTypeForPath('/partidos/comparar')).toBe('/partidos/comparar');
  });

  it('names every fixed page that vercel.json serves', () => {
    const source = vercelConfig.rewrites.find(({ source }) => source.startsWith('/:page('))?.source;
    const pages = source?.match(/\((.+)\)/)?.[1].split('|') ?? [];
    expect(pages.length).toBeGreaterThan(10);
    for (const page of pages) expect(pageTypeForPath(`/${page}`)).toBe(`/${page}`);
  });

  it('sends in the background only in production with a key, and failures do not affect the response', async () => {
    const agent = identifyAgent('GPTBot/1.0');
    const url = new URL('https://debaixodolho.pt/votacoes/V-420');
    let task: Promise<unknown> | undefined;
    const context = {
      waitUntil: (promise: Promise<unknown>) => {
        task = promise;
      },
    };
    const response = new Response('page unchanged', {
      status: 201,
      headers: { 'cache-control': 'public' },
    });
    const failingSend = async () => {
      throw new Error('PostHog unavailable');
    };

    scheduleAgentVisit(context, undefined, 'production', agent, url, failingSend);
    expect(task).toBeUndefined();
    scheduleAgentVisit(context, 'phc_public_test', 'preview', agent, url, failingSend);
    expect(task).toBeUndefined();
    scheduleAgentVisit(context, 'phc_public_test', 'production', agent, url, failingSend);
    await expect(task).resolves.toBeUndefined();
    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('public');
    expect(await response.text()).toBe('page unchanged');
  });

  it('swallows timeout failures in the background', async () => {
    const agent = identifyAgent('GPTBot/1.0');
    let task: Promise<unknown> | undefined;
    const context = {
      waitUntil: (promise: Promise<unknown>) => {
        task = promise;
      },
    };
    const timedOutSend = async () => {
      throw new DOMException('The request timed out', 'TimeoutError');
    };

    scheduleAgentVisit(
      context,
      'phc_public_test',
      'production',
      agent,
      new URL('https://debaixodolho.pt/'),
      timedOutSend
    );
    await expect(task).resolves.toBeUndefined();
  });

  it('does not send for ingest or assets', () => {
    let scheduled = false;
    const context = {
      waitUntil: () => {
        scheduled = true;
      },
    };
    const agent = identifyAgent('Googlebot/2.1');
    for (const path of [
      '/ingest/e/',
      '/assets/main.css',
      '/images/member.png',
      '/fonts/site.woff2',
    ]) {
      scheduleAgentVisit(
        context,
        'phc_public_test',
        'production',
        agent,
        new URL(`https://debaixodolho.pt${path}`)
      );
    }
    expect(scheduled).toBe(false);
  });
});
