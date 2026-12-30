import {
  type DeputyFacts,
  type DiplomaFacts,
  deputyPreview,
  diplomaPreview,
  type InitiativeFacts,
  initiativePreview,
  type PartyFacts,
  type PetitionFacts,
  partyPreview,
  petitionPreview,
  type SharePreview,
  staticPagePreview,
  themePreview,
  type VoteFacts,
  votePreview,
} from './previews.js';
import { isUuid, type ShareRoute } from './routes.js';

/** The public REST API of the database, with the same public key the site uses. */
export interface ShareBackend {
  supabaseUrl: string | undefined;
  supabaseKey: string | undefined;
  fetch: typeof fetch;
  /** Milliseconds before a lookup is given up, so a slow database never holds the page. */
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 2500;

/** Reads the names the Vercel project already has for the web app. */
export function backendFromEnv(
  env: Record<string, string | undefined>,
  fetchImpl: typeof fetch = fetch
): ShareBackend {
  return {
    supabaseUrl: env.VITE_SUPABASE_URL,
    supabaseKey: env.VITE_SUPABASE_ANON_KEY,
    fetch: fetchImpl,
  };
}

/** Rows of one table, or null when the request could not be made or failed. */
async function selectRows<T>(
  backend: ShareBackend,
  table: string,
  query: Record<string, string>
): Promise<T[] | null> {
  if (!backend.supabaseUrl || !backend.supabaseKey) return null;

  const url = new URL(`/rest/v1/${table}`, backend.supabaseUrl);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);

  try {
    const response = await backend.fetch(url, {
      headers: {
        apikey: backend.supabaseKey,
        Authorization: `Bearer ${backend.supabaseKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(backend.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const rows: unknown = await response.json();
    return Array.isArray(rows) ? (rows as T[]) : null;
  } catch {
    return null;
  }
}

async function selectOne<T>(
  backend: ShareBackend,
  table: string,
  query: Record<string, string>
): Promise<T | null> {
  const rows = await selectRows<T>(backend, table, { ...query, limit: '1' });
  return rows?.[0] ?? null;
}

/** The `sync_state.dataset` each kind of page is read from. Null: the newest of all. */
const DATASET: Record<ShareRoute['kind'], string | null> = {
  static: null,
  vote: 'iniciativas',
  initiative: 'iniciativas',
  deputy: 'informacao_base',
  party: 'informacao_base',
  diploma: 'diplomas',
  petition: 'peticoes',
  theme: 'iniciativas',
};

/** When the data behind a page was last read from the Parliament, or null. */
export async function loadDataDate(
  route: ShareRoute,
  backend: ShareBackend
): Promise<string | null> {
  const dataset = DATASET[route.kind];
  const row = await selectOne<{ last_synced_at: string | null }>(backend, 'sync_state', {
    select: 'last_synced_at',
    ...(dataset ? { dataset: `eq.${dataset}` } : { order: 'last_synced_at.desc.nullslast' }),
  });
  return row?.last_synced_at ?? null;
}

/**
 * The preview of a page, from the database. Null when the record does not exist or
 * could not be read: the caller then answers with the site's generic preview.
 */
export async function loadPreview(
  route: ShareRoute,
  backend: ShareBackend
): Promise<SharePreview | null> {
  switch (route.kind) {
    case 'static':
      return staticPagePreview(route.path);

    case 'theme':
      return themePreview(route.id);

    case 'vote': {
      const row = await selectOne<VoteFacts>(backend, 'party_votes', {
        select:
          'external_id,voted_at,result,is_unanimous,parties_favor,parties_against,parties_abstain,initiatives(number,type,title)',
        external_id: `eq.${route.id}`,
      });
      return row ? votePreview(row) : null;
    }

    case 'initiative': {
      const row = await selectOne<InitiativeFacts>(backend, 'initiatives', {
        select: 'external_id,title,number,type,type_desc,status,submitted_at',
        ...(isUuid(route.id)
          ? { or: `(id.eq.${route.id},external_id.eq.${route.id})` }
          : { external_id: `eq.${route.id}` }),
      });
      return row ? initiativePreview(row) : null;
    }

    case 'deputy': {
      const row = await selectOne<DeputyFacts>(backend, 'deputy_details', {
        select: 'id,name,short_name,party_acronym,district_name',
        id: `eq.${route.id}`,
      });
      return row ? deputyPreview(row) : null;
    }

    case 'party': {
      // The address holds the acronym in lower case. An underscore is a wildcard to
      // `ilike` and no acronym has one.
      if (route.id.includes('_')) return null;
      const row = await selectOne<PartyFacts>(backend, 'party_stats', {
        select: 'acronym,name,deputy_count',
        acronym: `ilike.${route.id}`,
      });
      return row ? partyPreview(row) : null;
    }

    case 'diploma': {
      const row = await selectOne<DiplomaFacts>(backend, 'diplomas', {
        select:
          'external_id,type,number,civil_year,title,is_published_dr,published_at,dr_number,dr_type,dar_published_at',
        external_id: `eq.${route.id}`,
      });
      return row ? diplomaPreview(row) : null;
    }

    case 'petition': {
      // `author` is never requested: a petitioner is a private citizen.
      const row = await selectOne<PetitionFacts>(backend, 'petitions', {
        select: 'external_id,number,session,legislature_roman,subject,status,entered_at',
        external_id: `eq.${route.id}`,
      });
      return row ? petitionPreview(row) : null;
    }
  }
}
