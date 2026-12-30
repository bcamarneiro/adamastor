/**
 * Reads the public tables through the same REST interface, and with the same public key, as
 * the site. There is only `GET`: this module has no way to write.
 */

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
export type Env = Record<string, string | undefined>;

/** A filter, an order or a limit, as PostgREST reads them from the address. */
export type QueryParam = readonly [name: string, value: string];

export interface RestResult<T> {
  rows: T[];
  /** The table or view is not in this database yet: there is nothing to show, and no failure. */
  missing: boolean;
}

export type RestGet = <T>(
  table: string,
  select: string,
  params?: readonly QueryParam[]
) => Promise<RestResult<T>>;

/** The data could not be read. It never carries the address, which holds what was asked. */
export class RestError extends Error {
  constructor(readonly status: number) {
    super(`A base de dados respondeu ${status}.`);
    this.name = 'RestError';
  }
}

export class NotConfiguredError extends Error {
  constructor() {
    super('O servidor não tem a base de dados configurada.');
    this.name = 'NotConfiguredError';
  }
}

const TIMEOUT_MS = 8000;
const MISSING_CODES = new Set(['42P01', 'PGRST205']);

/** The names the site's own build already uses; nothing new to configure. */
export function readConfig(env: Env): { url: string; key: string } | null {
  const url = env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  return url && key ? { url, key } : null;
}

export function createRestGet(env: Env, fetcher: Fetch): RestGet {
  return async <T>(table: string, select: string, params: readonly QueryParam[] = []) => {
    const config = readConfig(env);
    if (!config) throw new NotConfiguredError();

    const query = new URLSearchParams([['select', select], ...params.map(([k, v]) => [k, v])]);
    let response: Response;
    try {
      response = await fetcher(`${config.url}/rest/v1/${table}?${query}`, {
        method: 'GET',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new RestError(504);
    }

    if (response.ok) {
      const body: unknown = await response.json();
      return { rows: (Array.isArray(body) ? body : [body]) as T[], missing: false };
    }

    const problem = (await response.json().catch(() => null)) as { code?: string } | null;
    if (response.status === 404 || (problem?.code && MISSING_CODES.has(problem.code))) {
      return { rows: [], missing: true };
    }
    throw new RestError(response.status);
  };
}
