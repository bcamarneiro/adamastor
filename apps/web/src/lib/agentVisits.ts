export type AgentKind = 'training' | 'search' | 'user_request';

export interface KnownAgent {
  name: string;
  kind: AgentKind;
  token: RegExp;
}

/** Names documented by their operators; matching their User-Agent is not verification. */
export const KNOWN_AGENTS: readonly KnownAgent[] = [
  { name: 'GPTBot', kind: 'training', token: /(?:^|[\s;])GPTBot(?:\/|[\s;]|$)/i },
  { name: 'ClaudeBot', kind: 'training', token: /(?:^|[\s;])ClaudeBot(?:\/|[\s;]|$)/i },
  { name: 'OAI-SearchBot', kind: 'search', token: /(?:^|[\s;])OAI-SearchBot(?:\/|[\s;]|$)/i },
  { name: 'Claude-SearchBot', kind: 'search', token: /(?:^|[\s;])Claude-SearchBot(?:\/|[\s;]|$)/i },
  { name: 'PerplexityBot', kind: 'search', token: /(?:^|[\s;])PerplexityBot(?:\/|[\s;]|$)/i },
  { name: 'Googlebot', kind: 'search', token: /(?:^|[\s;])Googlebot(?:\/|[\s;]|$)/i },
  { name: 'Bingbot', kind: 'search', token: /(?:^|[\s;])bingbot(?:\/|[\s;]|$)/i },
  { name: 'ChatGPT-User', kind: 'user_request', token: /(?:^|[\s;])ChatGPT-User(?:\/|[\s;]|$)/i },
  { name: 'Claude-User', kind: 'user_request', token: /(?:^|[\s;])Claude-User(?:\/|[\s;]|$)/i },
  {
    name: 'Perplexity-User',
    kind: 'user_request',
    token: /(?:^|[\s;])Perplexity-User(?:\/|[\s;]|$)/i,
  },
];

export function identifyAgent(userAgent: string | null): Omit<KnownAgent, 'token'> | null {
  if (!userAgent) return null;
  const found = KNOWN_AGENTS.find(({ token }) => token.test(userAgent));
  return found ? { name: found.name, kind: found.kind } : null;
}

/** Pages with a fixed address; the test checks this list against `vercel.json`. */
const FIXED_PAGES =
  'lista|partidos|distritos|votacoes|como-votavas|agenda|perguntas|peticoes|diplomas|temas|initiatives|parliament|report-card|semana|dados|jornalistas|metodologia|missao|about|contribuir|privacidade'.split(
    '|'
  );

const PAGE_ROUTES: readonly [RegExp, string][] = [
  [/^\/$/, '/'],
  [/^\/deputado\/[^/]+$/, '/deputado/:id'],
  [/^\/distrito\/[^/]+$/, '/distrito/:slug'],
  [/^\/semana\/[^/]+$/, '/semana/:slug'],
  [/^\/votacoes\/[^/]+$/, '/votacoes/:id'],
  [/^\/peticoes\/[^/]+$/, '/peticoes/:id'],
  [/^\/diplomas\/[^/]+$/, '/diplomas/:id'],
  [/^\/temas\/[^/]+$/, '/temas/:slug'],
  [/^\/partidos\/comparar$/, '/partidos/comparar'],
  [/^\/distritos\/comparar$/, '/distritos/comparar'],
  [/^\/partidos\/[^/]+$/, '/partidos/:slug'],
  [/^\/initiatives\/[^/]+\/details$/, '/initiatives/:id/details'],
  [/^\/sitemaps\/[a-z0-9-]+\.xml$/, '/sitemaps/:kind.xml'],
  [/^\/feeds\/.+$/, '/feeds/:path'],
  [/^\/ingest(?:\/|$)/, 'static'],
  [/^\/api\/mcp$/, '/api/mcp'],
  [/^\/llms\.txt$/, '/llms.txt'],
  [/^\/robots\.txt$/, '/robots.txt'],
  [/^\/sitemap\.xml$/, '/sitemap.xml'],
  [/^\/(?:og|assets)(?:\/|$)/, 'static'],
  [/\.(?:avif|gif|jpe?g|png|svg|webp|ico|woff2?|ttf|otf|eot)$/i, 'static'],
];

/** Return a route pattern only; IDs, postal codes, and query strings never leave the request. */
export function pageTypeForPath(pathname: string): string {
  const page = pathname.slice(1);
  if (FIXED_PAGES.includes(page)) return `/${page}`;
  for (const [pattern, type] of PAGE_ROUTES) {
    if (pattern.test(pathname)) return type;
  }
  return 'other';
}

export interface AgentVisitPayload {
  api_key: string;
  event: 'agent_visit';
  properties: {
    distinct_id: string;
    agent: string;
    kind: AgentKind;
    page_type: string;
    $host: string;
    $process_person_profile: false;
    $geoip_disable: true;
  };
}

export function createAgentVisitPayload(
  key: string,
  agent: Omit<KnownAgent, 'token'>,
  url: URL
): AgentVisitPayload {
  return {
    api_key: key,
    event: 'agent_visit',
    properties: {
      distinct_id: `agent:${agent.name}`,
      agent: agent.name,
      kind: agent.kind,
      page_type: pageTypeForPath(url.pathname),
      $host: url.host,
      $process_person_profile: false,
      $geoip_disable: true,
    },
  };
}

export function scheduleAgentVisit(
  context: { waitUntil: (promise: Promise<unknown>) => void },
  key: string | undefined,
  environment: string | undefined,
  agent: Omit<KnownAgent, 'token'> | null,
  url: URL,
  send: (url: string, init: RequestInit) => Promise<unknown> = fetch
): void {
  if (
    !key ||
    environment !== 'production' ||
    !agent ||
    pageTypeForPath(url.pathname) === 'static'
  ) {
    return;
  }

  context.waitUntil(
    send('https://eu.i.posthog.com/capture/', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(createAgentVisitPayload(key, agent, url)),
      signal: AbortSignal.timeout(1_000),
    }).catch(() => undefined)
  );
}
