import { useQuery } from '@tanstack/react-query';
import {
  CURRENT_LEGISLATURE,
  type GovernmentQuestionsSummary,
  summarizeGovernmentQuestions,
} from 'shared';
import { supabase } from '@/lib/supabase';
import {
  buildQuestionItem,
  type GovernmentQuestionAddresseeRow,
  type GovernmentQuestionItem,
  type GovernmentQuestionRow,
  isMissingTableError,
  resolveQuestionsDataDate,
  toQuestionAddresseeInput,
} from './questions';

const FETCH_PAGE_SIZE = 1000;

const ADDRESSEE_SELECT = [
  'id',
  'question_id',
  'addressee_index',
  'entity_name',
  'sent_at',
  'is_extended',
  'extended_at',
  'extension_days',
  'is_resent',
  'resent_at',
  'is_returned',
  'is_withdrawn',
  'answered_at',
  'answer_entity',
  'answer_url',
  'answer_count',
  'updated_at',
  'question:government_questions!inner(id,external_id,number,legislature,legislature_roman,session,question_type,req_type,subject,submitted_at,sent_at,document_url,official_url,updated_at,authors:government_question_authors(id,question_id,deputy_id,cadastro_id,author_name,party_acronym,author_order))',
].join(',');

export interface GovernmentQuestionsDataset {
  items: GovernmentQuestionItem[];
  summary: GovernmentQuestionsSummary;
  dataDate: string | null;
  asOfIso: string;
  partyColors: Record<string, string | null>;
  /** True when the database tables are not yet deployed or contain no rows. */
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
    .eq('dataset_name', 'requerimentos')
    .maybeSingle();

  if (error || !data) return null;
  return (data as { last_synced_at: string | null }).last_synced_at;
}

async function fetchGovernmentQuestionsDataset(): Promise<GovernmentQuestionsDataset> {
  const asOfIso = todayUtcIso();
  const rows: GovernmentQuestionAddresseeRow[] = [];

  for (let page = 0; page < 20; page++) {
    const from = page * FETCH_PAGE_SIZE;
    const to = from + FETCH_PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from('government_question_addressees')
      .select(ADDRESSEE_SELECT)
      .eq('question.legislature', CURRENT_LEGISLATURE)
      .eq('question.question_type', 'Pergunta')
      .order('sent_at', { ascending: false, nullsFirst: false })
      .order('id', { ascending: true })
      .range(from, to);

    if (error) {
      if (isMissingTableError(error)) {
        return {
          items: [],
          summary: summarizeGovernmentQuestions([], asOfIso),
          dataDate: null,
          asOfIso,
          partyColors: {},
          isUnavailable: true,
        };
      }
      throw error;
    }

    const batch = (data ?? []) as unknown as GovernmentQuestionAddresseeRow[];
    rows.push(...batch);
    if (batch.length < FETCH_PAGE_SIZE) break;
  }

  const [partyColors, syncedAt] = await Promise.all([
    fetchPartyColors().catch(() => ({})),
    fetchQuestionsSyncedAt().catch(() => null),
  ]);

  const items = rows
    .map((row) => buildQuestionItem(row, asOfIso))
    .filter((item): item is GovernmentQuestionItem => item !== null);
  const summary = summarizeGovernmentQuestions(rows.map(toQuestionAddresseeInput), asOfIso);
  const dataDate = resolveQuestionsDataDate(items, syncedAt);

  return {
    items,
    summary,
    dataDate,
    asOfIso,
    partyColors,
    isUnavailable: items.length === 0,
  };
}

export function useGovernmentQuestions() {
  return useQuery({
    queryKey: ['government-questions', CURRENT_LEGISLATURE],
    queryFn: fetchGovernmentQuestionsDataset,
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
      'question:government_questions!inner(id,external_id,number,legislature,legislature_roman,session,question_type,req_type,subject,submitted_at,sent_at,document_url,official_url,addressees:government_question_addressees(id,question_id,addressee_index,entity_name,sent_at,is_extended,extended_at,extension_days,is_resent,resent_at,is_returned,is_withdrawn,answered_at,answer_entity,answer_url,answer_count))'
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
