import {
  type ActiveQuestionStatus,
  type AddresseeClassification,
  classifyQuestionAddressee,
  type MinistryQuestionSummary,
  type QuestionAddresseeInput,
  type QuestionAddresseeStatus,
  questionOfficialUrl,
} from 'shared';
import { matchesQuery } from '@/lib/text';

export interface GovernmentQuestionAuthorRow {
  id: string;
  question_id: string;
  deputy_id: string | null;
  cadastro_id: number;
  author_name: string;
  party_acronym: string;
  author_order: number;
}

export interface GovernmentQuestionRow {
  id: string;
  external_id: string;
  number: string;
  legislature: number;
  legislature_roman: string;
  session: number | null;
  question_type: string;
  req_type: string | null;
  subject: string;
  submitted_at: string | null;
  sent_at: string | null;
  document_url: string | null;
  official_url: string;
  updated_at?: string | null;
  authors?: GovernmentQuestionAuthorRow[];
}

export interface GovernmentQuestionAddresseeRow {
  id: string;
  question_id: string;
  addressee_index: number;
  entity_name: string | null;
  sent_at: string | null;
  is_extended: boolean;
  extended_at: string | null;
  extension_days: number | null;
  is_resent: boolean;
  resent_at: string | null;
  is_returned: boolean;
  is_withdrawn: boolean;
  answered_at: string | null;
  answer_entity: string | null;
  answer_url: string | null;
  answer_count: number;
  updated_at?: string | null;
  question: GovernmentQuestionRow | null;
}

export interface GovernmentQuestionItem {
  id: string;
  questionId: string;
  externalId: string;
  number: string;
  legislature: number;
  legislatureRoman: string;
  session: number | null;
  subject: string;
  submittedAt: string | null;
  documentUrl: string | null;
  officialUrl: string;
  addresseeIndex: number;
  entityName: string | null;
  sentAt: string | null;
  isExtended: boolean;
  extendedAt: string | null;
  extensionDays: number | null;
  isReturned: boolean;
  isWithdrawn: boolean;
  answeredAt: string | null;
  answerEntity: string | null;
  answerUrl: string | null;
  authors: GovernmentQuestionAuthorRow[];
  classification: AddresseeClassification;
}

export interface QuestionListFilters {
  status?: ActiveQuestionStatus | null;
  entity?: string | null;
  group?: string | null;
  search?: string;
}

export type MinistrySortField = 'entity' | 'sent' | 'answered' | 'overdue' | 'median';
export type SortDirection = 'asc' | 'desc';

export const STATUS_OPTIONS: Array<{
  value: ActiveQuestionStatus | null;
  param: string;
  label: string;
}> = [
  { value: null, param: '', label: 'Todos os estados' },
  { value: 'answered', param: 'respondida', label: 'Respondida' },
  { value: 'awaiting', param: 'no-prazo', label: 'No prazo' },
  { value: 'overdue', param: 'prazo-ultrapassado', label: 'Prazo ultrapassado' },
];

export const STATUS_LABEL: Record<QuestionAddresseeStatus, string> = {
  answered: 'Respondida',
  awaiting: 'A aguardar no prazo',
  overdue: 'Prazo ultrapassado',
  withdrawn: 'Retirada',
  returned: 'Devolvida',
  unsent: 'Sem data de envio',
};

const PT_NUMBER = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 });

/** Format an integer or half-day median in PT-PT, or "sem dados" when missing. */
export function formatDays(days: number | null | undefined): string {
  if (days === null || days === undefined || !Number.isFinite(days)) return 'sem dados';
  if (days === 1) return '1 dia';
  return `${PT_NUMBER.format(days)} dias`;
}

/** Format a YYYY-MM-DD date as DD/MM/AAAA without local timezone shifts. */
export function formatIsoDatePt(iso: string | null | undefined): string {
  if (!iso) return 'sem dados';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return 'sem dados';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Format a YYYY-MM-DD or ISO timestamp as "29 de dezembro de 2026". */
export function formatLongDatePt(iso: string | null | undefined): string {
  if (!iso) return 'sem dados';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return 'sem dados';
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('pt-PT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/** Detect PostgREST / Postgres errors caused by tables not yet existing in the database. */
export function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; status?: unknown; message?: unknown; details?: unknown };
  const code = typeof err.code === 'string' ? err.code : '';
  if (code === '42P01' || code === 'PGRST205' || code === 'PGRST200') return true;
  if (err.status === 404) return true;
  const text = `${typeof err.message === 'string' ? err.message : ''} ${
    typeof err.details === 'string' ? err.details : ''
  }`.toLowerCase();
  return (
    text.includes('does not exist') ||
    text.includes('could not find the table') ||
    text.includes('schema cache')
  );
}

/** Convert a joined DB row into the shared counting input shape. */
export function toQuestionAddresseeInput(
  row: GovernmentQuestionAddresseeRow
): QuestionAddresseeInput {
  const authors = row.question?.authors ?? [];
  return {
    questionId: row.question_id,
    entityName: row.entity_name,
    sentAt: row.sent_at,
    isExtended: row.is_extended,
    extendedAt: row.extended_at,
    extensionDays: row.extension_days,
    answeredAt: row.answered_at,
    isWithdrawn: row.is_withdrawn,
    isReturned: row.is_returned,
    authorGroups: authors.map((a) => a.party_acronym),
  };
}

/** Build a classified, display-ready item from a joined DB addressee row. */
export function buildQuestionItem(
  row: GovernmentQuestionAddresseeRow,
  asOfIso: string
): GovernmentQuestionItem | null {
  const q = row.question;
  if (!q) return null;
  const authors = [...(q.authors ?? [])].sort((a, b) => a.author_order - b.author_order);
  const input = toQuestionAddresseeInput(row);
  return {
    id: row.id,
    questionId: q.id,
    externalId: q.external_id,
    number: q.number,
    legislature: q.legislature,
    legislatureRoman: q.legislature_roman,
    session: q.session,
    subject: q.subject,
    submittedAt: q.submitted_at,
    documentUrl: q.document_url,
    officialUrl: q.official_url || questionOfficialUrl(q.external_id),
    addresseeIndex: row.addressee_index,
    entityName: row.entity_name,
    sentAt: row.sent_at,
    isExtended: row.is_extended,
    extendedAt: row.extended_at,
    extensionDays: row.extension_days,
    isReturned: row.is_returned,
    isWithdrawn: row.is_withdrawn,
    answeredAt: row.answered_at,
    answerEntity: row.answer_entity,
    answerUrl: row.answer_url,
    authors,
    classification: classifyQuestionAddressee(input, asOfIso),
  };
}

/** Filter counted question items by state, ministry, author group, and accent-insensitive text. */
export function filterGovernmentQuestions(
  items: readonly GovernmentQuestionItem[],
  filters: QuestionListFilters
): GovernmentQuestionItem[] {
  const search = filters.search?.trim() ?? '';

  return items
    .filter((item) => {
      if (!item.classification.counted) return false;
      if (filters.status && item.classification.status !== filters.status) return false;
      if (filters.entity && item.entityName !== filters.entity) return false;
      if (filters.group && !item.authors.some((a) => a.party_acronym === filters.group)) {
        return false;
      }
      if (search) {
        const searchable = [
          item.subject,
          item.number,
          item.entityName ?? '',
          ...item.authors.map((a) => `${a.author_name} ${a.party_acronym}`),
        ].join(' ');
        if (!matchesQuery(searchable, search)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dateCmp = (b.sentAt ?? '').localeCompare(a.sentAt ?? '');
      if (dateCmp !== 0) return dateCmp;
      const numA = Number.parseInt(a.number, 10) || 0;
      const numB = Number.parseInt(b.number, 10) || 0;
      if (numB !== numA) return numB - numA;
      return a.addresseeIndex - b.addresseeIndex;
    });
}

/** Sort ministry summaries; missing medians always sit at the bottom. Never adds rank numbers. */
export function sortMinistrySummaries(
  rows: readonly MinistryQuestionSummary[],
  field: MinistrySortField,
  direction: SortDirection
): MinistryQuestionSummary[] {
  const factor = direction === 'asc' ? 1 : -1;

  return [...rows].sort((a, b) => {
    if (field === 'entity') {
      return a.entityName.localeCompare(b.entityName, 'pt-PT') * factor;
    }

    if (field === 'median') {
      if (a.medianAnswerDays === null && b.medianAnswerDays === null) {
        return a.entityName.localeCompare(b.entityName, 'pt-PT');
      }
      if (a.medianAnswerDays === null) return 1;
      if (b.medianAnswerDays === null) return -1;
      if (a.medianAnswerDays !== b.medianAnswerDays) {
        return (a.medianAnswerDays - b.medianAnswerDays) * factor;
      }
      return a.entityName.localeCompare(b.entityName, 'pt-PT');
    }

    const diff = (a[field] - b[field]) * factor;
    if (diff !== 0) return diff;
    return a.entityName.localeCompare(b.entityName, 'pt-PT');
  });
}

/** Determine the most recent data date from sync_state or the records themselves. */
export function resolveQuestionsDataDate(
  items: readonly GovernmentQuestionItem[],
  syncedAt: string | null | undefined
): string | null {
  if (syncedAt && /^\d{4}-\d{2}-\d{2}/.test(syncedAt)) {
    return syncedAt.slice(0, 10);
  }
  let latest: string | null = null;
  for (const item of items) {
    for (const candidate of [item.answeredAt, item.sentAt, item.submittedAt]) {
      if (candidate && (!latest || candidate > latest)) {
        latest = candidate;
      }
    }
  }
  return latest;
}

/** Build the question reference label (e.g. "Pergunta n.º 50/XVII/1"). */
export function formatQuestionReference(
  item: Pick<GovernmentQuestionItem, 'number' | 'legislatureRoman' | 'session'>
): string {
  const parts = [item.number, item.legislatureRoman, item.session ? String(item.session) : null]
    .filter(Boolean)
    .join('/');
  return parts ? `Pergunta n.º ${parts}` : 'Pergunta';
}
