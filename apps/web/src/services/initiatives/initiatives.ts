import { accentInsensitivePattern, postgrestQuote } from '@/lib/text';
import { officialUrl, type VoteResult } from '@/services/votes/votes';

export const INITIATIVE_TYPES = [
  'Apreciação Parlamentar',
  'Inquérito Parlamentar',
  'Projeto de Deliberação',
  'Projeto de Lei',
  'Projeto de Resolução',
  'Proposta de Lei',
  'Proposta de Resolução',
] as const;

export interface InitiativeVote {
  id: string;
  external_id?: string | null;
  session_number: number | null;
  voted_at: string;
  result: VoteResult;
  is_unanimous: boolean;
  parties_favor: string[] | null;
  parties_against: string[] | null;
  parties_abstain: string[] | null;
}

export interface InitiativeAuthor {
  id: string;
  name: string;
  short_name: string | null;
  party_acronym: string | null;
  party_color: string | null;
}

export interface InitiativeRecord {
  id: string;
  external_id: string;
  title: string;
  number: string | null;
  type: string | null;
  type_desc: string | null;
  status: string | null;
  submitted_at: string | null;
  legislature: number;
  source_url: string | null;
  party_votes: InitiativeVote[];
  authors?: InitiativeAuthor[];
}

export interface InitiativeFilters {
  search?: string;
  type?: string | null;
  status?: string | null;
  withVotes?: boolean;
  legislature?: number | null;
  /** Only the initiatives of this theme. */
  theme?: string | null;
}

export interface InitiativesPageResult {
  items: InitiativeRecord[];
  totalCount: number | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

/**
 * Display name for an initiative type.
 * Production sync stores the full description in `type`, while seeded fixtures
 * may store an abbreviation in `type` and the full name in `type_desc`.
 */
export function initiativeTypeLabel(
  initiative: Pick<InitiativeRecord, 'type' | 'type_desc'>
): string {
  return initiative.type_desc?.trim() || initiative.type?.trim() || 'Iniciativa';
}

/** Official parlamento.pt record URL for an initiative. */
export function initiativeOfficialUrl(
  initiative: Pick<InitiativeRecord, 'external_id' | 'source_url'>
): string {
  return initiative.source_url?.trim() || officialUrl(initiative.external_id);
}

/**
 * PostgREST `.or(...)` filter matching an initiative type across both `type`
 * and `type_desc` (accent- and case-insensitive).
 */
export function buildTypeFilterExpr(type: string): string {
  const quoted = postgrestQuote(`^${accentInsensitivePattern(type)}$`);
  return `type.imatch.${quoted},type_desc.imatch.${quoted}`;
}

/** Orders votes from newest to oldest, with session number as a tie-breaker. */
export function sortVotesNewestFirst(votes: InitiativeVote[]): InitiativeVote[] {
  return [...votes].sort((a, b) => {
    const byDate = (b.voted_at || '').localeCompare(a.voted_at || '');
    if (byDate !== 0) return byDate;
    return (b.session_number ?? 0) - (a.session_number ?? 0);
  });
}
