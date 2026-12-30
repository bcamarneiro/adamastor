import { useQuery } from '@tanstack/react-query';
import { CURRENT_LEGISLATURE } from 'shared';
import {
  type IsoWeekBounds,
  isoWeekBounds,
  isoWeekOfDate,
  isoWeekOfInstantInLisbon,
  isValidIsoWeek,
  nextIsoWeek,
} from '@/lib/share/isoWeek';
import { supabase } from '@/lib/supabase';
import {
  AGENDA_LIST_COLUMNS,
  type AgendaEvent,
  isMissingTableError,
} from '@/services/agenda/agenda';
import {
  groupDistrictWeekActivity,
  MAX_WEEK_VOTES,
  selectWeekVotes,
  type WeekDistrictDeputy,
  type WeekInitiativeRow,
  type WeekQuestionRow,
  type WeekVoteRow,
} from './week';

const VOTES_LIMIT = 200;
const INITIATIVES_LIMIT = 200;
const QUESTIONS_LIMIT = 200;
const AGENDA_LIMIT = 50;

const WEEK_VOTE_COLUMNS =
  'external_id, initiative_id, session_number, voted_at, result, is_unanimous, parties_favor, parties_against, parties_abstain, initiatives(external_id, number, type, type_desc, title, status)';

const WEEK_DISTRICT_COLUMNS =
  'id, name, slug, deputies(id, name, short_name, is_active, legislature, parties(acronym, color))';

const WEEK_INITIATIVE_COLUMNS =
  'external_id, title, number, type, type_desc, status, submitted_at, initiative_authors!inner(deputy_id)';

const WEEK_QUESTION_COLUMNS =
  'id, external_id, number, legislature_roman, session, subject, sent_at, official_url, government_question_authors!inner(deputy_id), government_question_addressees(entity_name, is_returned, is_withdrawn)';

export interface WeekDistrictRecord {
  id: string;
  name: string;
  slug: string;
  deputies: WeekDistrictDeputy[];
}

interface RawDistrictDeputy {
  id: string;
  name?: string | null;
  short_name?: string | null;
  is_active?: boolean | null;
  legislature?: number | null;
  parties?:
    | { acronym: string | null; color: string | null }
    | Array<{ acronym: string | null; color: string | null }>
    | null;
}

interface RawDistrictRow {
  id: string;
  name: string;
  slug: string;
  deputies?: RawDistrictDeputy[] | null;
}

function partyOf(raw: RawDistrictDeputy['parties']): {
  acronym: string | null;
  color: string | null;
} {
  if (!raw) return { acronym: null, color: null };
  const item = Array.isArray(raw) ? raw[0] : raw;
  return { acronym: item?.acronym ?? null, color: item?.color ?? null };
}

/** Query 1: district metadata and its active deputies in a single request. */
async function fetchWeekDistrict(slug: string): Promise<WeekDistrictRecord | null> {
  const { data, error } = await supabase
    .from('districts')
    .select(WEEK_DISTRICT_COLUMNS)
    .eq('slug', slug)
    .eq('deputies.is_active', true)
    .limit(1);

  if (error) throw error;
  const row = ((data ?? []) as unknown as RawDistrictRow[])[0];
  if (!row) return null;

  const deputies: WeekDistrictDeputy[] = (row.deputies ?? [])
    .filter(
      (dep) =>
        dep.is_active !== false &&
        (dep.legislature == null || dep.legislature === CURRENT_LEGISLATURE)
    )
    .map((dep) => {
      const party = partyOf(dep.parties);
      return {
        id: dep.id,
        short_name: dep.short_name?.trim() || dep.name?.trim() || 'Sem nome',
        party_acronym: party.acronym,
        party_color: party.color,
      };
    })
    .sort((a, b) => a.short_name.localeCompare(b.short_name, 'pt') || a.id.localeCompare(b.id));

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    deputies,
  };
}

export interface WeekVotesResult {
  weekId: string;
  bounds: IsoWeekBounds;
  selectedVotes: WeekVoteRow[];
  totalVotesInWeek: number | null;
  hasAnyVotes: boolean;
}

/**
 * Query 2: votes for the requested ISO week, OR when no week is requested, the latest
 * votes so the default week (latest week with recorded votes) resolves in one round-trip.
 */
async function fetchWeekVotes(requestedWeek: string | null): Promise<WeekVotesResult> {
  const validWeek = requestedWeek && isValidIsoWeek(requestedWeek) ? requestedWeek : null;

  if (validWeek) {
    const bounds = isoWeekBounds(validWeek) as IsoWeekBounds;
    const { data, error, count } = await supabase
      .from('party_votes')
      .select(WEEK_VOTE_COLUMNS, { count: 'exact' })
      .gte('voted_at', bounds.monday)
      .lte('voted_at', bounds.sunday)
      .order('voted_at', { ascending: false })
      .order('external_id', { ascending: true })
      .limit(VOTES_LIMIT);

    if (error) throw error;
    const rows = (data ?? []) as unknown as WeekVoteRow[];
    const selectedVotes = selectWeekVotes(rows, MAX_WEEK_VOTES);
    return {
      weekId: validWeek,
      bounds,
      selectedVotes,
      totalVotesInWeek: count ?? rows.length,
      hasAnyVotes: rows.length > 0,
    };
  }

  const { data, error } = await supabase
    .from('party_votes')
    .select(WEEK_VOTE_COLUMNS)
    .order('voted_at', { ascending: false })
    .order('external_id', { ascending: true })
    .limit(VOTES_LIMIT);

  if (error) throw error;
  const rows = (data ?? []) as unknown as WeekVoteRow[];
  const latestDate = rows[0]?.voted_at;
  const fallbackWeek = isoWeekOfInstantInLisbon();
  const weekId = (latestDate ? isoWeekOfDate(latestDate) : null) ?? fallbackWeek;
  const bounds = isoWeekBounds(weekId) as IsoWeekBounds;

  const weekRows = rows.filter(
    (vote) => vote.voted_at >= bounds.monday && vote.voted_at <= bounds.sunday
  );
  const lastRow = rows[rows.length - 1];
  const allWeekRowsLoaded =
    rows.length < VOTES_LIMIT || (lastRow != null && lastRow.voted_at < bounds.monday);

  return {
    weekId,
    bounds,
    selectedVotes: selectWeekVotes(weekRows, MAX_WEEK_VOTES),
    totalVotesInWeek: allWeekRowsLoaded ? weekRows.length : null,
    hasAnyVotes: weekRows.length > 0,
  };
}

interface RawInitiativeRow {
  external_id: string;
  title: string | null;
  number: string | null;
  type: string | null;
  type_desc: string | null;
  status: string | null;
  submitted_at: string | null;
  initiative_authors?: Array<{ deputy_id: string }> | null;
}

/** Query 3: initiatives signed by this district's deputies in the week. */
async function fetchDistrictWeekInitiatives(
  deputyIds: string[],
  bounds: IsoWeekBounds
): Promise<WeekInitiativeRow[]> {
  if (deputyIds.length === 0) return [];

  const { data, error } = await supabase
    .from('initiatives')
    .select(WEEK_INITIATIVE_COLUMNS)
    .eq('legislature', CURRENT_LEGISLATURE)
    .gte('submitted_at', bounds.monday)
    .lte('submitted_at', bounds.sunday)
    .in('initiative_authors.deputy_id', deputyIds)
    .order('submitted_at', { ascending: false })
    .order('external_id', { ascending: true })
    .limit(INITIATIVES_LIMIT);

  if (error) throw error;
  return ((data ?? []) as unknown as RawInitiativeRow[]).map((row) => ({
    external_id: row.external_id,
    title: row.title,
    number: row.number,
    type: row.type,
    type_desc: row.type_desc,
    status: row.status,
    submitted_at: row.submitted_at,
    deputy_ids: (row.initiative_authors ?? []).map((author) => author.deputy_id),
  }));
}

interface RawQuestionRow {
  id: string;
  external_id: string;
  number: string;
  legislature_roman: string;
  session: number | null;
  subject: string;
  sent_at: string | null;
  official_url: string;
  government_question_authors?: Array<{ deputy_id: string }> | null;
  government_question_addressees?: Array<{
    entity_name: string | null;
    is_returned?: boolean | null;
    is_withdrawn?: boolean | null;
  }> | null;
}

export interface WeekQuestionsResult {
  items: WeekQuestionRow[];
  unavailable: boolean;
}

/** Query 4: written questions sent to the Government by this district's deputies in the week. */
async function fetchDistrictWeekQuestions(
  deputyIds: string[],
  bounds: IsoWeekBounds
): Promise<WeekQuestionsResult> {
  if (deputyIds.length === 0) return { items: [], unavailable: false };

  const { data, error } = await supabase
    .from('government_questions')
    .select(WEEK_QUESTION_COLUMNS)
    .eq('legislature', CURRENT_LEGISLATURE)
    .eq('question_type', 'Pergunta')
    .gte('sent_at', bounds.monday)
    .lte('sent_at', bounds.sunday)
    .in('government_question_authors.deputy_id', deputyIds)
    .order('sent_at', { ascending: false })
    .order('external_id', { ascending: true })
    .limit(QUESTIONS_LIMIT);

  if (error) {
    if (isMissingTableError(error)) return { items: [], unavailable: true };
    throw error;
  }

  const items: WeekQuestionRow[] = [];
  for (const row of (data ?? []) as unknown as RawQuestionRow[]) {
    const addressees = row.government_question_addressees ?? [];
    const activeAddressees = addressees.filter((addr) => !addr.is_returned && !addr.is_withdrawn);
    // Exclude questions whose addressees were all returned or withdrawn.
    if (addressees.length > 0 && activeAddressees.length === 0) continue;

    const entities = [
      ...new Set(
        activeAddressees
          .map((addr) => addr.entity_name?.trim())
          .filter((name): name is string => Boolean(name))
      ),
    ];

    items.push({
      id: row.id,
      external_id: row.external_id,
      number: row.number,
      legislature_roman: row.legislature_roman,
      session: row.session,
      subject: row.subject,
      sent_at: row.sent_at,
      official_url: row.official_url,
      entities,
      deputy_ids: (row.government_question_authors ?? []).map((author) => author.deputy_id),
    });
  }

  return { items, unavailable: false };
}

export interface WeekAgendaResult {
  items: AgendaEvent[];
  unavailable: boolean;
}

/** Query 5: parliamentary agenda events for the coming week (week following the displayed week). */
async function fetchComingWeekAgenda(bounds: IsoWeekBounds): Promise<WeekAgendaResult> {
  const { data, error } = await supabase
    .from('agenda_events')
    .select(AGENDA_LIST_COLUMNS)
    .gte('event_date', bounds.monday)
    .lte('event_date', bounds.sunday)
    .order('event_date', { ascending: true })
    .order('plenary_sort', { ascending: true })
    .order('start_time', { ascending: true, nullsFirst: false })
    .order('order_value', { ascending: true })
    .order('external_id', { ascending: true })
    .limit(AGENDA_LIMIT);

  if (error) {
    if (isMissingTableError(error)) return { items: [], unavailable: true };
    throw error;
  }

  return {
    items: (data ?? []) as unknown as AgendaEvent[],
    unavailable: false,
  };
}

/**
 * Loads all data for `/semana` and `/semana/:districtSlug` in at most 5 queries
 * (plus the shared `sync_state` query already run by `DataFreshnessBanner` = 6 max).
 */
export function useWeekDigest(districtSlug: string | null, requestedWeek: string | null) {
  const districtQuery = useQuery({
    queryKey: ['week-district', districtSlug],
    queryFn: () => fetchWeekDistrict(districtSlug as string),
    enabled: Boolean(districtSlug),
    staleTime: 1000 * 60 * 60,
  });

  const votesQuery = useQuery({
    queryKey: ['week-votes', requestedWeek ?? 'latest'],
    queryFn: () => fetchWeekVotes(requestedWeek),
    enabled: Boolean(districtSlug),
    staleTime: 1000 * 60 * 30,
  });

  const resolvedWeekId = votesQuery.data?.weekId ?? null;
  const resolvedBounds = votesQuery.data?.bounds ?? null;
  const comingWeekId = resolvedWeekId ? nextIsoWeek(resolvedWeekId) : null;
  const comingBounds = comingWeekId ? isoWeekBounds(comingWeekId) : null;

  const deputies = districtQuery.data?.deputies ?? [];
  const deputyIds = deputies.map((d) => d.id);

  const initiativesQuery = useQuery({
    queryKey: ['week-initiatives', districtSlug, resolvedWeekId],
    queryFn: () => fetchDistrictWeekInitiatives(deputyIds, resolvedBounds as IsoWeekBounds),
    enabled: Boolean(districtQuery.data && resolvedBounds && deputyIds.length > 0),
    staleTime: 1000 * 60 * 30,
  });

  const questionsQuery = useQuery({
    queryKey: ['week-questions', districtSlug, resolvedWeekId],
    queryFn: () => fetchDistrictWeekQuestions(deputyIds, resolvedBounds as IsoWeekBounds),
    enabled: Boolean(districtQuery.data && resolvedBounds && deputyIds.length > 0),
    staleTime: 1000 * 60 * 30,
    retry: (failureCount, err) => !isMissingTableError(err) && failureCount < 1,
  });

  const agendaQuery = useQuery({
    queryKey: ['week-agenda', comingWeekId],
    queryFn: () => fetchComingWeekAgenda(comingBounds as IsoWeekBounds),
    enabled: Boolean(districtSlug && comingBounds),
    staleTime: 1000 * 60 * 15,
    retry: (failureCount, err) => !isMissingTableError(err) && failureCount < 1,
  });

  const activity = groupDistrictWeekActivity(
    deputies,
    initiativesQuery.data ?? [],
    questionsQuery.data?.items ?? []
  );

  return {
    districtQuery,
    votesQuery,
    initiativesQuery,
    questionsQuery,
    agendaQuery,
    resolvedWeekId,
    resolvedBounds,
    comingWeekId,
    comingBounds,
    activity,
  };
}
