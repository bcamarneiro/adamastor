import { loadLists, type ReadRows, type SummarySection } from './lists.js';
import {
  type DeputyFacts,
  type DiplomaFacts,
  type DistrictFacts,
  deputyPreview,
  diplomaPreview,
  districtPreview,
  homePreview,
  type InitiativeFacts,
  initiativePreview,
  type PartyFacts,
  type PetitionFacts,
  partyPreview,
  petitionPreview,
  type SharePreview,
  type StaticPagePath,
  staticPagePreview,
  themePreview,
  type VoteFacts,
  votePreview,
  weekDistrictPreview,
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

type RowsOutcome<T> = { ok: true; rows: T[] } | { ok: false };

/** Rows of one table, distinguishing an empty answer (reachable) from a failure. */
async function selectRowsOutcome<T>(
  backend: ShareBackend,
  table: string,
  query: Record<string, string>
): Promise<RowsOutcome<T>> {
  if (!backend.supabaseUrl || !backend.supabaseKey) return { ok: false };

  let url: URL;
  try {
    url = new URL(`/rest/v1/${table}`, backend.supabaseUrl);
  } catch {
    return { ok: false };
  }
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
    if (!response.ok) return { ok: false };
    const rows: unknown = await response.json();
    return Array.isArray(rows) ? { ok: true, rows: rows as T[] } : { ok: false };
  } catch {
    return { ok: false };
  }
}

export type LoadOutcome<T> =
  | { status: 'found'; data: T }
  | { status: 'not_found' }
  | { status: 'unavailable' };

async function selectOneOutcome<T>(
  backend: ShareBackend,
  table: string,
  query: Record<string, string>
): Promise<LoadOutcome<T>> {
  const result = await selectRowsOutcome<T>(backend, table, { ...query, limit: '1' });
  if (!result.ok) return { status: 'unavailable' };
  const row = result.rows[0];
  return row ? { status: 'found', data: row } : { status: 'not_found' };
}

/** The `sync_state.dataset` each kind of page is read from. Null: the newest of all. */
const DATASET: Record<ShareRoute['kind'], string | null> = {
  home: null,
  static: null,
  vote: 'iniciativas',
  initiative: 'iniciativas',
  deputy: 'informacao_base',
  party: 'informacao_base',
  district: 'informacao_base',
  week: null,
  diploma: 'diplomas',
  petition: 'peticoes',
  theme: 'iniciativas',
};

const STATIC_DATASET: Partial<Record<StaticPagePath, string>> = {
  '/lista': 'informacao_base',
  '/partidos': 'informacao_base',
  '/partidos/comparar': 'informacao_base',
  '/distritos': 'informacao_base',
  '/distritos/comparar': 'informacao_base',
  '/report-card': 'informacao_base',
  '/votacoes': 'iniciativas',
  '/como-votavas': 'iniciativas',
  '/initiatives': 'iniciativas',
  '/diplomas': 'diplomas',
  '/peticoes': 'peticoes',
  '/agenda': 'agenda',
  '/perguntas': 'requerimentos',
};

/** When the data behind a page was last read from the Parliament, or null. */
export async function loadDataDate(
  route: ShareRoute,
  backend: ShareBackend
): Promise<string | null> {
  const dataset =
    route.kind === 'static' ? (STATIC_DATASET[route.path] ?? null) : DATASET[route.kind];
  const result = await selectOneOutcome<{ last_synced_at: string | null }>(backend, 'sync_state', {
    select: 'last_synced_at',
    ...(dataset ? { dataset: `eq.${dataset}` } : { order: 'last_synced_at.desc.nullslast' }),
  });
  return result.status === 'found' ? (result.data.last_synced_at ?? null) : null;
}

export type LoadedRecord =
  | { kind: 'home'; preview: SharePreview }
  | { kind: 'static'; path: StaticPagePath; preview: SharePreview }
  | { kind: 'theme'; id: string; preview: SharePreview }
  | { kind: 'vote'; preview: SharePreview; facts: VoteFacts }
  | { kind: 'initiative'; preview: SharePreview; facts: InitiativeFacts }
  | { kind: 'deputy'; preview: SharePreview; facts: DeputyFacts }
  | { kind: 'party'; preview: SharePreview; facts: PartyFacts }
  | { kind: 'district'; preview: SharePreview; facts: DistrictFacts }
  | { kind: 'week'; preview: SharePreview; facts: DistrictFacts; week?: string }
  | { kind: 'diploma'; preview: SharePreview; facts: DiplomaFacts }
  | { kind: 'petition'; preview: SharePreview; facts: PetitionFacts };

export type LoadedPage = LoadedRecord & {
  dataDate: string | null;
  /** The lists the page shows, already in order. */
  sections?: SummarySection[];
  /** True when one of the lists could not be read, and so is not in `sections`. */
  partial?: boolean;
};

async function loadRecordOutcome(
  route: ShareRoute,
  backend: ShareBackend
): Promise<LoadOutcome<LoadedRecord>> {
  switch (route.kind) {
    case 'home':
      return { status: 'found', data: { kind: 'home', preview: homePreview() } };

    case 'static':
      return {
        status: 'found',
        data: { kind: 'static', path: route.path, preview: staticPagePreview(route.path) },
      };

    case 'theme':
      return {
        status: 'found',
        data: { kind: 'theme', id: route.id, preview: themePreview(route.id) },
      };

    case 'vote': {
      const outcome = await selectOneOutcome<VoteFacts>(backend, 'party_votes', {
        select:
          'external_id,voted_at,result,is_unanimous,parties_favor,parties_against,parties_abstain,initiatives(external_id,number,type,title)',
        external_id: `eq.${route.id}`,
      });
      if (outcome.status !== 'found') return outcome;
      return {
        status: 'found',
        data: { kind: 'vote', facts: outcome.data, preview: votePreview(outcome.data) },
      };
    }

    case 'initiative': {
      const outcome = await selectOneOutcome<InitiativeFacts>(backend, 'initiatives', {
        select:
          'external_id,title,number,type,type_desc,status,submitted_at,legislature,source_url',
        ...(isUuid(route.id)
          ? { or: `(id.eq.${route.id},external_id.eq.${route.id})` }
          : { external_id: `eq.${route.id}` }),
      });
      if (outcome.status !== 'found') return outcome;
      return {
        status: 'found',
        data: {
          kind: 'initiative',
          facts: outcome.data,
          preview: initiativePreview(outcome.data),
        },
      };
    }

    case 'deputy': {
      // Never request work_score, grade, national_rank, district_rank, photo_url or birth_date.
      const outcome = await selectOneOutcome<DeputyFacts>(backend, 'deputy_details', {
        select:
          'id,name,short_name,party_acronym,district_name,district_slug,deputy_source_url,legislature,attendance_rate,meetings_attended,meetings_total,proposal_count',
        id: `eq.${route.id}`,
      });
      if (outcome.status !== 'found') return outcome;
      return {
        status: 'found',
        data: { kind: 'deputy', facts: outcome.data, preview: deputyPreview(outcome.data) },
      };
    }

    case 'party': {
      // The address holds the acronym in lower case. An underscore is a wildcard to
      // `ilike` and no acronym has one.
      if (route.id.includes('_')) return { status: 'not_found' };
      const outcome = await selectOneOutcome<PartyFacts>(backend, 'party_stats', {
        select: 'acronym,name,deputy_count',
        acronym: `ilike.${route.id}`,
      });
      if (outcome.status !== 'found') return outcome;
      return {
        status: 'found',
        data: { kind: 'party', facts: outcome.data, preview: partyPreview(outcome.data) },
      };
    }

    case 'district': {
      const outcome = await selectOneOutcome<DistrictFacts>(backend, 'districts', {
        select: 'name,slug,deputy_count',
        slug: `eq.${route.id}`,
      });
      if (outcome.status !== 'found') return outcome;
      return {
        status: 'found',
        data: { kind: 'district', facts: outcome.data, preview: districtPreview(outcome.data) },
      };
    }

    case 'week': {
      const outcome = await selectOneOutcome<DistrictFacts>(backend, 'districts', {
        select: 'name,slug,deputy_count',
        slug: `eq.${route.id}`,
      });
      if (outcome.status !== 'found') return outcome;
      return {
        status: 'found',
        data: {
          kind: 'week',
          facts: outcome.data,
          week: route.week,
          preview: weekDistrictPreview(outcome.data, route.week),
        },
      };
    }

    case 'diploma': {
      const outcome = await selectOneOutcome<DiplomaFacts>(backend, 'diplomas', {
        select:
          'external_id,type,number,civil_year,title,is_published_dr,published_at,dr_number,dr_type,dar_published_at,legislature,text_url,dr_url,dar_url',
        external_id: `eq.${route.id}`,
      });
      if (outcome.status !== 'found') return outcome;
      return {
        status: 'found',
        data: { kind: 'diploma', facts: outcome.data, preview: diplomaPreview(outcome.data) },
      };
    }

    case 'petition': {
      // `author` is never requested: a petitioner is a private citizen.
      const outcome = await selectOneOutcome<PetitionFacts>(backend, 'petitions', {
        select: 'external_id,number,session,legislature_roman,subject,status,entered_at',
        external_id: `eq.${route.id}`,
      });
      if (outcome.status !== 'found') return outcome;
      return {
        status: 'found',
        data: { kind: 'petition', facts: outcome.data, preview: petitionPreview(outcome.data) },
      };
    }
  }
}

/**
 * Loads the page's facts, lists and data date, distinguishing a record that does not exist
 * (`not_found`) from a database that could not be reached (`unavailable`).
 * A failure to read `sync_state` or a list never turns a found page into an error.
 */
export async function loadPageData(
  route: ShareRoute,
  backend: ShareBackend
): Promise<LoadOutcome<LoadedPage>> {
  const read: ReadRows = async <T>(table: string, query: Record<string, string>) => {
    const result = await selectRowsOutcome<T>(backend, table, query);
    return result.ok ? result.rows : null;
  };
  const loadedRecord = loadRecordOutcome(route, backend);
  const [record, lists, dataDate] = await Promise.all([
    loadedRecord,
    loadedRecord.then((found) => (found.status === 'found' ? loadLists(found.data, read) : null)),
    loadDataDate(route, backend).catch(() => null),
  ]);
  if (record.status !== 'found') return record;
  return {
    status: 'found',
    data: {
      ...record.data,
      dataDate,
      sections: lists?.sections ?? [],
      partial: lists?.partial ?? false,
    },
  };
}

/**
 * The preview of a page, from the database. Null when the record does not exist or
 * could not be read: the caller then answers with the site's generic preview.
 */
export async function loadPreview(
  route: ShareRoute,
  backend: ShareBackend
): Promise<SharePreview | null> {
  const outcome = await loadRecordOutcome(route, backend);
  return outcome.status === 'found' ? outcome.data.preview : null;
}
