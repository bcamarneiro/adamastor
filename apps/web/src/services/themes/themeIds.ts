import { CURRENT_LEGISLATURE } from 'shared';
import { supabase } from '@/lib/supabase';
import { THEME_KINDS, type ThemeKind } from './themes';

/** The part of a query that the lists of a page add: filters and order. */
// biome-ignore lint/suspicious/noExplicitAny: the Supabase client is not typed in this app.
type Refine = (query: any) => any;

export interface ThemeIdsPage {
  /** External ids, in the order of the list. */
  ids: string[];
  /** How many items of the theme pass the filters. `null` when it was not asked for. */
  totalCount: number | null;
  /** The theme tables are not there yet. */
  unavailable: boolean;
}

function isMissingRelation(error: unknown): boolean {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    (message ?? '').toLowerCase().includes('does not exist')
  );
}

/**
 * Which items of one theme a list shows, read from that kind's theme view. The view chooses
 * and orders; the list page then asks its own table for those rows, so a row filtered by
 * theme carries exactly the same facts as any other row.
 */
export async function fetchThemeIds(
  kind: ThemeKind,
  theme: string,
  refine: Refine,
  range: { from: number; to: number },
  options: { count?: boolean; signal?: AbortSignal; legislature?: number | null } = {}
): Promise<ThemeIdsPage> {
  const view = THEME_KINDS.find((candidate) => candidate.id === kind)?.view ?? '';
  let query = supabase
    .from(view)
    .select('external_id', options.count ? { count: 'exact' } : undefined)
    .eq('theme', theme);
  const legislature = options.legislature === undefined ? CURRENT_LEGISLATURE : options.legislature;
  if (legislature !== null) query = query.eq('legislature', legislature);
  query = refine(query).range(range.from, range.to);
  if (options.signal) query = query.abortSignal(options.signal);

  const { data, error, count } = await query;
  if (error) {
    if (isMissingRelation(error)) return { ids: [], totalCount: null, unavailable: true };
    throw error;
  }
  const rows = (data ?? []) as unknown as { external_id: string | number | null }[];
  return {
    ids: rows.flatMap((row) => (row.external_id === null ? [] : [String(row.external_id)])),
    totalCount: options.count ? (count ?? null) : null,
    unavailable: false,
  };
}

/** Rows fetched by id come back in any order: put them in the order of the ids. */
export function inIdOrder<T>(
  ids: readonly string[],
  rows: readonly T[],
  idOf: (row: T) => string | number | null | undefined
): T[] {
  const byId = new Map<string, T>();
  for (const row of rows) {
    const id = idOf(row);
    if (id !== null && id !== undefined) byId.set(String(id), row);
  }
  return ids.flatMap((id) => {
    const row = byId.get(id);
    return row ? [row] : [];
  });
}
