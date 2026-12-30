import type { VoteResult } from '../votes/votes';

export const DIPLOMAS_OPEN_DATA_URL =
  'https://www.parlamento.pt/Cidadania/Paginas/DADiplomasAprovados.aspx';

export const DIPLOMA_TYPES = [
  'Lei',
  'Lei Orgânica',
  'Resolução da Assembleia da República',
  'Decreto da Assembleia da República',
  'Resolução',
  'Deliberação',
] as const;

export type DiplomaPublicationFilter = 'published' | 'unpublished';

export interface DiplomaPublication {
  date: string | null;
  number: string | null;
  type: string | null;
  type_code: string | null;
  is_dr: boolean;
  is_dar: boolean;
  supplement: string | null;
  observations: string | null;
  url: string | null;
}

export interface DiplomaTypeCount {
  type: string;
  count: number;
  published_dr: number;
}

export interface DiplomaSummary {
  legislature: number;
  total_canonical: number;
  total_raw: number;
  superseded_count: number;
  published_dr_count: number;
  /** Canonical DR-eligible acts (excludes internal DAR-only Deliberações) without DR publication. */
  not_published_dr_count: number;
  deliberacoes_count: number;
  by_type: DiplomaTypeCount[];
  available_years: number[];
  median_days_vote_to_dr: number | null;
  median_sample_count: number;
  last_synced_at: string | null;
}

export interface DiplomaListItem {
  external_id: string;
  type: string;
  type_code: string | null;
  /** Official diploma number including any Numero2 suffix (e.g. "73-A", "19-B", "4-PL"). */
  number: string | null;
  civil_year: number | null;
  session: number | null;
  legislature: number;
  title: string;
  text_url: string | null;
  is_published_dr: boolean;
  published_at: string | null;
  dr_number: string | null;
  dr_type: string | null;
  dr_url: string | null;
  dar_published_at: string | null;
  dar_number: string | null;
  dar_url: string | null;
  decree_external_id: string | null;
  decree_number: string | null;
  decree_year: number | null;
  activity_date: string | null;
}

export interface DiplomaInitiativeRef {
  initiative_external_id: string;
  initiative_number: string | null;
  initiative_type: string | null;
  initiative_text_url: string | null;
}

export interface DiplomaDetail extends DiplomaListItem {
  observations: string | null;
  superseded_by_external_id: string | null;
  publications: DiplomaPublication[];
  diploma_initiatives: DiplomaInitiativeRef[];
}

export interface DiplomaRelatedInitiative {
  id: string;
  external_id: string;
  title: string;
  number: string | null;
  type: string | null;
  status: string | null;
  submitted_at: string | null;
}

export interface DiplomaRelatedVote {
  external_id: string;
  initiative_id: string;
  session_number: number | null;
  voted_at: string;
  result: VoteResult;
  is_unanimous: boolean;
  parties_favor: string[] | null;
  parties_against: string[] | null;
  parties_abstain: string[] | null;
}

export interface DiplomaBrief {
  external_id: string;
  type: string;
  number: string | null;
  civil_year: number | null;
  title: string;
  is_published_dr: boolean;
  published_at: string | null;
  dar_published_at: string | null;
}

export interface DiplomaTimelineData {
  diploma: DiplomaDetail;
  supersededBy: DiplomaBrief | null;
  initiatives: DiplomaRelatedInitiative[];
  votes: DiplomaRelatedVote[];
  lastSyncedAt: string | null;
}

export interface TimelineMetrics {
  submittedAt: string | null;
  finalVoteAt: string | null;
  darPublishedAt: string | null;
  publishedAt: string | null;
  daysSubmittedToVote: number | null;
  daysVoteToDar: number | null;
  daysDarToDr: number | null;
  /** True when the official DAR publication date falls after the DR publication date. */
  darAfterDr: boolean;
  daysVoteToPublished: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function diplomaPath(externalId: string): string {
  return `/diplomas/${encodeURIComponent(externalId)}`;
}

export function initiativeDetailsPath(externalId: string): string {
  return `/initiatives/${encodeURIComponent(externalId)}/details`;
}

export function formatDiplomaRef(
  diploma: Pick<DiplomaListItem, 'type' | 'number' | 'civil_year'>
): string {
  if (diploma.number && diploma.civil_year) {
    return `${diploma.type} n.º ${diploma.number}/${diploma.civil_year}`;
  }
  if (diploma.number) {
    return `${diploma.type} n.º ${diploma.number}`;
  }
  if (diploma.civil_year) {
    return `${diploma.type} (${diploma.civil_year})`;
  }
  return diploma.type;
}

export function formatDurationDays(count: number): string {
  if (count === 0) return 'no mesmo dia';
  return `${count} ${count === 1 ? 'dia' : 'dias'}`;
}

export function formatDaysLabel(count: number): string {
  return `${count} ${count === 1 ? 'dia' : 'dias'}`;
}

/**
 * Exact calendar days from `startIso` to `endIso` (YYYY-MM-DD prefix).
 * Returns `null` when either date is missing, invalid, or out of order.
 */
export function calendarDaysBetween(
  startIso: string | null | undefined,
  endIso: string | null | undefined
): number | null {
  if (!startIso || !endIso) return null;
  const s = parseUtcDate(startIso);
  const e = parseUtcDate(endIso);
  if (s === null || e === null) return null;
  const diff = Math.round((e - s) / DAY_MS);
  return diff >= 0 ? diff : null;
}

function parseUtcDate(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  return Number.isFinite(ms) ? ms : null;
}

/** Maps Parliament's single-letter IniTipo code to a plain Portuguese name. */
export function initiativeTypeName(code: string | null | undefined): string {
  switch (code) {
    case 'J':
      return 'Projeto de Lei';
    case 'P':
      return 'Proposta de Lei';
    case 'R':
      return 'Projeto de Resolução';
    case 'S':
      return 'Proposta de Resolução';
    case 'D':
      return 'Projeto de Deliberação';
    case 'A':
      return 'Apreciação Parlamentar';
    case 'I':
      return 'Inquérito Parlamentar';
    default:
      return 'Iniciativa';
  }
}

/**
 * Detects PostgREST / PostgreSQL errors caused by tables or RPCs that have not
 * been migrated yet so the UI shows "sem dados" cleanly instead of crashing.
 */
export function isMissingRelationError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; status?: unknown; message?: unknown; details?: unknown };
  const code = typeof err.code === 'string' ? err.code : '';
  const status = typeof err.status === 'number' ? err.status : 0;
  const message = typeof err.message === 'string' ? err.message : '';

  if (code === '42P01' || code === '42883' || code === 'PGRST205' || code === 'PGRST202') {
    return true;
  }
  if (status === 404) return true;
  if (
    /Could not find the (table|function)/i.test(message) ||
    /relation .* does not exist/i.test(message)
  ) {
    return true;
  }
  return false;
}

/**
 * Upper date bound for votes belonging to this diploma.
 * For DR-published acts we bound by the DR publication date; for superseded or
 * unpublished parliamentary acts (e.g. an earlier Decreto before a veto re-vote)
 * we bound by that diploma's own DAR date so later re-votes are excluded.
 */
export function voteCutoffDateForDiploma(diploma: DiplomaDetail): string | null {
  if (diploma.is_published_dr && diploma.published_at) {
    return diploma.published_at;
  }
  return diploma.dar_published_at ?? null;
}

/** Returns only the votes dated on or before this diploma's applicable cutoff date. */
export function filterRelevantVotes(data: DiplomaTimelineData): DiplomaRelatedVote[] {
  const cutoff = voteCutoffDateForDiploma(data.diploma);
  if (!cutoff) return data.votes;
  return data.votes.filter((v) => Boolean(v.voted_at) && v.voted_at <= cutoff);
}

/** Computes the key milestone dates and inter-step durations for a diploma timeline. */
export function computeTimelineMetrics(data: DiplomaTimelineData): TimelineMetrics {
  const submittedDates = data.initiatives
    .map((ini) => ini.submitted_at)
    .filter((d): d is string => Boolean(d))
    .sort();
  const submittedAt = submittedDates[0] ?? null;

  const publishedAt = data.diploma.is_published_dr ? data.diploma.published_at : null;
  const darPublishedAt = data.diploma.dar_published_at ?? null;
  const darAfterDr = Boolean(darPublishedAt && publishedAt && darPublishedAt > publishedAt);

  const relevantVotes = filterRelevantVotes(data);
  const approvedVotes = relevantVotes
    .filter((v) => v.result === 'approved' && Boolean(v.voted_at))
    .map((v) => v.voted_at)
    .sort();
  const finalVoteAt = approvedVotes[approvedVotes.length - 1] ?? null;

  return {
    submittedAt,
    finalVoteAt,
    darPublishedAt,
    publishedAt,
    daysSubmittedToVote: calendarDaysBetween(submittedAt, finalVoteAt),
    daysVoteToDar: calendarDaysBetween(finalVoteAt, darPublishedAt),
    daysDarToDr: darAfterDr ? null : calendarDaysBetween(darPublishedAt, publishedAt),
    darAfterDr,
    daysVoteToPublished: calendarDaysBetween(finalVoteAt, publishedAt),
  };
}
