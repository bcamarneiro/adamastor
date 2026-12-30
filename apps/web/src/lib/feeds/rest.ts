/**
 * Read-only PostgREST client for Atom feeds, using the site's public anon key.
 * Never logs and never puts request URLs or query strings into error messages.
 */

export type FeedEnv = Record<string, string | undefined>;
export type FeedFetch = (input: string, init?: RequestInit) => Promise<Response>;
export type QueryParam = readonly [name: string, value: string];

export interface SelectResult<T> {
  rows: T[];
  missing: boolean;
}

export interface RpcResult<T> {
  data: T | null;
  missing: boolean;
}

export interface FeedRestClient {
  selectRows<T>(
    table: string,
    select: string,
    params?: readonly QueryParam[]
  ): Promise<SelectResult<T>>;
  callRpc<T>(fnName: string, params?: readonly QueryParam[]): Promise<RpcResult<T>>;
}

/** Raised when the database is unconfigured, unreachable, or returns a server error. */
export class FeedBackendError extends Error {
  constructor(readonly status = 503) {
    super('Base de dados temporariamente indisponível.');
    this.name = 'FeedBackendError';
  }
}

const DEFAULT_TIMEOUT_MS = 8000;
const MISSING_CODES = new Set(['42P01', '42883', 'PGRST202', 'PGRST205']);

function readConfig(env: FeedEnv): { url: string; key: string } | null {
  const url = env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  return url && key ? { url, key } : null;
}

async function performGet(
  env: FeedEnv,
  fetcher: FeedFetch,
  path: string,
  query: URLSearchParams,
  timeoutMs: number
): Promise<{ ok: true; body: unknown } | { ok: false; missing: boolean; status: number }> {
  const config = readConfig(env);
  if (!config) throw new FeedBackendError(503);

  const queryString = query.toString();
  const fullUrl = queryString ? `${config.url}${path}?${queryString}` : `${config.url}${path}`;

  let response: Response;
  try {
    response = await fetcher(fullUrl, {
      method: 'GET',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new FeedBackendError(503);
  }

  if (response.ok) {
    try {
      const body: unknown = await response.json();
      return { ok: true, body };
    } catch {
      throw new FeedBackendError(503);
    }
  }

  const problem = (await response.json().catch(() => null)) as { code?: string } | null;
  if (response.status === 404 || (problem?.code && MISSING_CODES.has(problem.code))) {
    return { ok: false, missing: true, status: response.status };
  }

  throw new FeedBackendError(503);
}

export function createFeedRestClient(
  env: FeedEnv,
  fetcher: FeedFetch = (input, init) => fetch(input, init),
  timeoutMs = DEFAULT_TIMEOUT_MS
): FeedRestClient {
  return {
    async selectRows<T>(table: string, select: string, params: readonly QueryParam[] = []) {
      const query = new URLSearchParams([['select', select], ...params.map(([k, v]) => [k, v])]);
      const outcome = await performGet(env, fetcher, `/rest/v1/${table}`, query, timeoutMs);
      if (!outcome.ok) return { rows: [], missing: outcome.missing };
      const rows = Array.isArray(outcome.body) ? outcome.body : [outcome.body];
      return { rows: rows as T[], missing: false };
    },

    async callRpc<T>(fnName: string, params: readonly QueryParam[] = []) {
      const query = new URLSearchParams(params.map(([k, v]) => [k, v]));
      const outcome = await performGet(env, fetcher, `/rest/v1/rpc/${fnName}`, query, timeoutMs);
      if (!outcome.ok) return { data: null, missing: outcome.missing };
      return { data: (outcome.body ?? null) as T | null, missing: false };
    },
  };
}
