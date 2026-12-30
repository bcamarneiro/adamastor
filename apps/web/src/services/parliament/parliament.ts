import { readableName } from '@/lib/names';
import { accentInsensitivePattern, postgrestQuote } from '@/lib/text';

export interface ParliamentParty {
  id: string;
  acronym: string;
  name: string;
  color: string | null;
}

export interface ParliamentDistrict {
  id: string;
  name: string;
  slug: string | null;
}

export interface ParliamentStatusEntry {
  status: string;
  start_date: string;
  end_date: string | null;
}

export interface ParliamentDeputy {
  id: string;
  external_id: string;
  name: string;
  short_name: string | null;
  is_active: boolean;
  mandate_start: string | null;
  mandate_end: string | null;
  legislature: number;
  parties: Pick<ParliamentParty, 'id' | 'acronym' | 'color'> | null;
  districts: Pick<ParliamentDistrict, 'id' | 'name'> | null;
  deputy_status_history: ParliamentStatusEntry[];
}

export interface ParliamentFilters {
  search?: string;
  district?: string | null;
  party?: string | null;
  legislature?: number | null;
  /** When true, includes deputies who held a seat earlier in this legislature (never-seated Suplentes remain excluded). */
  includeFormer?: boolean;
}

export interface ParliamentPageResult {
  items: ParliamentDeputy[];
  totalCount: number | null;
}

export interface ParliamentSummary {
  parties: ParliamentParty[];
  districts: ParliamentDistrict[];
  totalDeputies: number | null;
}

/**
 * Picks the most recent official status from `deputy_status_history`.
 * Active rows (`end_date === null`) take precedence, then the latest `start_date`.
 * When no status history is recorded and the deputy is not active, states that the mandate ended.
 */
export function latestDeputyStatus(
  deputy: Pick<ParliamentDeputy, 'is_active' | 'deputy_status_history'>
): string | null {
  const history = deputy.deputy_status_history ?? [];
  if (history.length > 0) {
    const sorted = [...history].sort((a, b) => {
      const aOpen = a.end_date === null ? 1 : 0;
      const bOpen = b.end_date === null ? 1 : 0;
      if (aOpen !== bOpen) return bOpen - aOpen;
      return (b.start_date || '').localeCompare(a.start_date || '');
    });
    return sorted[0]?.status?.trim() || null;
  }
  return deputy.is_active ? null : 'Mandato cessado';
}

/** Parliamentary name in readable case, falling back to full name. */
export function deputyDisplayName(deputy: Pick<ParliamentDeputy, 'short_name' | 'name'>): string {
  return readableName(deputy.short_name?.trim() || deputy.name);
}

/** Builds a PostgREST `.or(...)` expression for accent-insensitive search on name and short_name. */
export function buildDeputySearchExpr(search: string): string {
  const quoted = postgrestQuote(accentInsensitivePattern(search));
  return `name.imatch.${quoted},short_name.imatch.${quoted}`;
}

/** Unwraps an embedded PostgREST relation that may be an object, single-element array, or null. */
export function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}
