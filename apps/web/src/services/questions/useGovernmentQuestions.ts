import { keepPreviousData, useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import {
  CURRENT_LEGISLATURE,
  type GovernmentQuestionsSummary,
  summarizeGovernmentQuestions,
} from 'shared';
import { supabase } from '@/lib/supabase';
import { accentInsensitivePattern } from '@/lib/text';
import {
  buildQuestionItem,
  buildQuestionListItem,
  type GovernmentQuestionAddresseeRow,
  type GovernmentQuestionItem,
  type GovernmentQuestionListItem,
  type GovernmentQuestionListRow,
  type GovernmentQuestionRow,
  isMissingTableError,
  normalizeSummaryRpcPayload,
  type QuestionListFilters,
  resolveQuestionsDataDate,
  toQuestionAddresseeInput,
} from './questions';

export const QUESTIONS_PAGE_SIZE = 30;

/** Columns fetched for each list page (omits `search_text` so it never crosses the wire). */
export const QUESTION_LIST_COLUMNS = [
  'id',
  'question_id',
  'external_id',
  'number',
  'legislature',
  'legislature_roman',
  'session',
  'subject',
  'submitted_at',
  'document_url',
  'official_url',
  'addressee_index',
  'entity_name',
  'sent_at',
  'is_extended',
  'extended_at',
  'extension_days',
  'answered_at',
  'answer_entity',
  'answer_url',
  'deadline_date',
  'first_author_name',
  'first_author_group',
  'author_count',
  'author_groups',
].join(',');

export interface GovernmentQuestionsSummaryData {
  summary: GovernmentQuestionsSummary;
  dataDate: string | null;
  asOfIso: string;
  partyColors: Record<string, string | null>;
  /** True when the database objects are not yet deployed or contain no counted rows. */
  isUnavailable: boolean;
}

export interface GovernmentQuestionsPage {
  items: GovernmentQuestionListItem[];
  totalCount: number | null;
  isUnavailable: boolean;
}

function todayUtcIso(): string {
  return new Date().toISOString().slice(0, 10);
}

async function fetchPartyColors(): Promise<Record<string, string | null>> {
  const { data, error } = await supabase.from('parties').select('acronym, color');
  if (error || !data) return {};
  const map: Record<string, string | null> = {};
  for (const row of data as Array<{ acronym: string; color: string | null }>) {
    map[row.acronym] = row.color;
  }
  return map;
}

async function fetchQuestionsSyncedAt(): Promise<string | null> {
  const { data, error } = await supabase
    .from('sync_state')
    .select('last_synced_at')
    .eq('dataset', 'requerimentos')
    .maybeSingle();

  if (error || !data) return null;
  return (data as { last_synced_at: string | null }).last_synced_at;
}

async function fetchGovernmentQuestionsSummary(): Promise<GovernmentQuestionsSummaryData> {
  const asOfIso = todayUtcIso();

  const [rpcRes, partyColors, syncedAt] = await Promise.all([
    supabase.rpc('get_government_questions_summary', {
      p_legislature: CURRENT_LEGISLATURE,
      p_as_of: asOfIso,
    }),
    fetchPartyColors().catch(() => ({})),
    fetchQuestionsSyncedAt().catch(() => null),
  ]);

  if (rpcRes.error) {
    if (isMissingTableError(rpcRes.error)) {
      return {
        summary: summarizeGovernmentQuestions([], asOfIso),
        dataDate: null,
        asOfIso,
        partyColors,
        isUnavailable: true,
      };
    }
    throw rpcRes.error;
  }

  const { summary, latestRecordDate } = normalizeSummaryRpcPayload(rpcRes.data);
  const dataDate = resolveQuestionsDataDate(latestRecordDate, syncedAt);

  return {
    summary,
    dataDate,
    asOfIso,
    partyColors,
    isUnavailable: summary.totals.sent === 0,
  };
}

/** Fetch aggregated totals, ministry summary, and group counts in one compact RPC call. */
export function useGovernmentQuestionsSummary() {
  return useQuery({
    queryKey: ['government-questions-summary', CURRENT_LEGISLATURE],
    queryFn: fetchGovernmentQuestionsSummary,
    staleTime: 1000 * 60 * 30,
  });
}

async function fetchGovernmentQuestionsPage(
  filters: QuestionListFilters,
  page: number,
  pageSize: number
): Promise<GovernmentQuestionsPage> {
  const asOfIso = todayUtcIso();
  const from = page * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('government_question_list_items')
    .select(QUESTION_LIST_COLUMNS, { count: 'exact' })
    .eq('legislature', CURRENT_LEGISLATURE)
    .order('sent_at', { ascending: false })
    .order('id', { ascending: true })
    .range(from, to);

  if (filters.status === 'answered') {
    query = query.not('answered_at', 'is', null);
  } else if (filters.status === 'overdue') {
    query = query.is('answered_at', null).lt('deadline_date', asOfIso);
  } else if (filters.status === 'awaiting') {
    query = query.is('answered_at', null).gte('deadline_date', asOfIso);
  }

  if (filters.entity) {
    query = query.eq('entity_name', filters.entity);
  }

  if (filters.group) {
    query = query.contains('author_groups', [filters.group]);
  }

  const search = filters.search?.trim();
  if (search) {
    const words = search.split(/\s+/).filter(Boolean);
    for (const word of words) {
      query = query.filter('search_text', 'imatch', accentInsensitivePattern(word));
    }
  }

  const { data, error, count } = await query;

  if (error) {
    if (isMissingTableError(error)) {
      return { items: [], totalCount: 0, isUnavailable: true };
    }
    throw error;
  }

  const rows = (data ?? []) as unknown as GovernmentQuestionListRow[];
  return {
    items: rows.map((row) => buildQuestionListItem(row, asOfIso)),
    totalCount: count,
    isUnavailable: false,
  };
}

/** Server-paginated, server-filtered questions list (30 items per page). */
export function useGovernmentQuestionsList(
  filters: QuestionListFilters,
  pageSize = QUESTIONS_PAGE_SIZE
) {
  return useInfiniteQuery({
    queryKey: [
      'government-questions-list',
      CURRENT_LEGISLATURE,
      filters.status ?? null,
      filters.entity ?? null,
      filters.group ?? null,
      filters.search ?? '',
      pageSize,
    ],
    queryFn: ({ pageParam }) => fetchGovernmentQuestionsPage(filters, pageParam, pageSize),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.items.length === pageSize ? all.length : undefined),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 30,
  });
}

interface DeputyQuestionAuthorJoinRow {
  question:
    | (GovernmentQuestionRow & {
        addressees?: Omit<GovernmentQuestionAddresseeRow, 'question'>[];
      })
    | null;
}

export interface DeputyQuestionsResult {
  items: GovernmentQuestionItem[];
  summary: GovernmentQuestionsSummary;
  isUnavailable: boolean;
}

async function fetchDeputyQuestions(deputyId: string): Promise<DeputyQuestionsResult> {
  const asOfIso = todayUtcIso();

  const { data, error } = await supabase
    .from('government_question_authors')
    .select(
      'question:government_questions!inner(id,external_id,number,legislature,legislature_roman,session,question_type,subject,official_url,addressees:government_question_addressees(id,question_id,addressee_index,entity_name,sent_at,is_extended,extended_at,extension_days,is_returned,is_withdrawn,answered_at))'
    )
    .eq('deputy_id', deputyId)
    .eq('question.legislature', CURRENT_LEGISLATURE)
    .eq('question.question_type', 'Pergunta');

  if (error) {
    if (isMissingTableError(error)) {
      return {
        items: [],
        summary: summarizeGovernmentQuestions([], asOfIso),
        isUnavailable: true,
      };
    }
    throw error;
  }

  const joined = (data ?? []) as unknown as DeputyQuestionAuthorJoinRow[];
  const addresseeRows: GovernmentQuestionAddresseeRow[] = [];

  for (const entry of joined) {
    const q = entry.question;
    if (!q) continue;
    for (const addr of q.addressees ?? []) {
      addresseeRows.push({ ...addr, question: q });
    }
  }

  const allItems = addresseeRows
    .map((row) => buildQuestionItem(row, asOfIso))
    .filter((item): item is GovernmentQuestionItem => item !== null);

  const summary = summarizeGovernmentQuestions(
    addresseeRows.map(toQuestionAddresseeInput),
    asOfIso
  );

  const countedItems = allItems
    .filter((item) => item.classification.counted)
    .sort((a, b) => (b.sentAt ?? '').localeCompare(a.sentAt ?? ''));

  return {
    items: countedItems,
    summary,
    isUnavailable: false,
  };
}

export function useDeputyQuestions(deputyId: string | null | undefined) {
  return useQuery({
    queryKey: ['deputy-government-questions', deputyId, CURRENT_LEGISLATURE],
    queryFn: () => fetchDeputyQuestions(deputyId as string),
    enabled: Boolean(deputyId),
    staleTime: 1000 * 60 * 30,
  });
}

const AUTHOR_LINKS_CHUNK = 30;

interface QuestionAuthorLinkRow {
  question_id: string;
  deputy_id: string | null;
  author_name: string | null;
}

/** For each question, the deputy id of each author the Parliament's file matched, by name. */
async function fetchQuestionAuthorLinks(
  questionIds: string[]
): Promise<Record<string, Record<string, string>>> {
  const { data, error } = await supabase
    .from('government_question_authors')
    .select('question_id, deputy_id, author_name')
    .in('question_id', questionIds)
    .not('deputy_id', 'is', null);
  if (error) {
    if (isMissingTableError(error)) return {};
    throw error;
  }
  const links: Record<string, Record<string, string>> = {};
  for (const row of (data ?? []) as unknown as QuestionAuthorLinkRow[]) {
    if (!row.deputy_id || !row.author_name) continue;
    links[row.question_id] = { ...links[row.question_id], [row.author_name]: row.deputy_id };
  }
  return links;
}

/**
 * Where the list can link an author to a deputy page: question id, then author name, then
 * deputy id. Only authors the database already matched to a deputy are here; the others stay
 * as plain text. Asked 30 questions at a time, as the list grows.
 */
export function useQuestionAuthorLinks(
  questionIds: readonly string[]
): Map<string, Record<string, string>> {
  const ids = [...new Set(questionIds)];
  const chunks: string[][] = [];
  for (let start = 0; start < ids.length; start += AUTHOR_LINKS_CHUNK) {
    chunks.push(ids.slice(start, start + AUTHOR_LINKS_CHUNK));
  }
  const results = useQueries({
    queries: chunks.map((chunk) => ({
      queryKey: ['government-question-author-links', chunk],
      queryFn: () => fetchQuestionAuthorLinks(chunk),
      staleTime: 1000 * 60 * 30,
      retry: false,
    })),
  });
  const links = new Map<string, Record<string, string>>();
  for (const result of results) {
    for (const [id, byName] of Object.entries(result.data ?? {})) links.set(id, byName);
  }
  return links;
}
