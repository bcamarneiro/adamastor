import {
  type ActiveQuestionStatus,
  type AddresseeClassification,
  classifyQuestionAddressee,
  type GovernmentQuestionsSummary,
  type GroupQuestionSummary,
  type MinistryQuestionSummary,
  type QuestionAddresseeInput,
  type QuestionAddresseeStatus,
  questionOfficialUrl,
} from 'shared';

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
  req_type?: string | null;
  subject: string;
  submitted_at?: string | null;
  sent_at?: string | null;
  document_url?: string | null;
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
  is_resent?: boolean;
  resent_at?: string | null;
  is_returned: boolean;
  is_withdrawn: boolean;
  answered_at: string | null;
  answer_entity?: string | null;
  answer_url?: string | null;
  answer_count?: number;
  updated_at?: string | null;
  question: GovernmentQuestionRow | null;
}

/** Row returned by the lightweight `government_question_list_items` SQL view. */
export interface GovernmentQuestionListRow {
  id: string;
  question_id: string;
  external_id: string;
  number: string;
  legislature: number;
  legislature_roman: string;
  session: number | null;
  subject: string;
  submitted_at: string | null;
  document_url: string | null;
  official_url: string;
  addressee_index: number;
  entity_name: string | null;
  sent_at: string | null;
  is_extended: boolean;
  extended_at: string | null;
  extension_days: number | null;
  answered_at: string | null;
  answer_entity: string | null;
  answer_url: string | null;
  deadline_date: string | null;
  first_author_name: string | null;
  first_author_group: string | null;
  author_count: number;
  author_groups: string[] | null;
}

/** Display-ready item for the paginated `/perguntas` list. */
export interface GovernmentQuestionListItem {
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
  answeredAt: string | null;
  answerEntity: string | null;
  answerUrl: string | null;
  firstAuthorName: string | null;
  firstAuthorGroup: string | null;
  authorCount: number;
  authorGroups: string[];
  classification: AddresseeClassification;
}

/** Display-ready item for the deputy profile block. */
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

export interface SummaryRpcPayload extends GovernmentQuestionsSummary {
  latestRecordDate?: string | null;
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

/** Detect PostgREST / Postgres errors caused by tables, views, or RPCs not yet existing. */
export function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; status?: unknown; message?: unknown; details?: unknown };
  const code = typeof err.code === 'string' ? err.code : '';
  if (
    code === '42P01' ||
    code === '42883' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    code === 'PGRST200'
  ) {
    return true;
  }
  if (err.status === 404) return true;
  const text = `${typeof err.message === 'string' ? err.message : ''} ${
    typeof err.details === 'string' ? err.details : ''
  }`.toLowerCase();
  return (
    text.includes('does not exist') ||
    text.includes('could not find the table') ||
    text.includes('could not find the function') ||
    text.includes('schema cache')
  );
}

/** Convert a joined DB row (used on deputy pages) into the shared counting input shape. */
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

/** Build a classified, display-ready item from a joined DB addressee row (deputy page). */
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
    submittedAt: q.submitted_at ?? null,
    documentUrl: q.document_url ?? null,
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
    answerEntity: row.answer_entity ?? null,
    answerUrl: row.answer_url ?? null,
    authors,
    classification: classifyQuestionAddressee(input, asOfIso),
  };
}

/** Build a classified item from the lightweight `government_question_list_items` view row. */
export function buildQuestionListItem(
  row: GovernmentQuestionListRow,
  asOfIso: string
): GovernmentQuestionListItem {
  const authorGroups = [...(row.author_groups ?? [])].sort((a, b) => a.localeCompare(b, 'pt-PT'));
  const classification = classifyQuestionAddressee(
    {
      questionId: row.question_id,
      entityName: row.entity_name,
      sentAt: row.sent_at,
      isExtended: row.is_extended,
      extendedAt: row.extended_at,
      extensionDays: row.extension_days,
      answeredAt: row.answered_at,
      isWithdrawn: false,
      isReturned: false,
      authorGroups,
    },
    asOfIso
  );

  return {
    id: row.id,
    questionId: row.question_id,
    externalId: row.external_id,
    number: row.number,
    legislature: row.legislature,
    legislatureRoman: row.legislature_roman,
    session: row.session,
    subject: row.subject,
    submittedAt: row.submitted_at,
    documentUrl: row.document_url,
    officialUrl: row.official_url || questionOfficialUrl(row.external_id),
    addresseeIndex: row.addressee_index,
    entityName: row.entity_name,
    sentAt: row.sent_at,
    isExtended: row.is_extended,
    extendedAt: row.extended_at,
    extensionDays: row.extension_days,
    answeredAt: row.answered_at,
    answerEntity: row.answer_entity,
    answerUrl: row.answer_url,
    firstAuthorName: row.first_author_name,
    firstAuthorGroup: row.first_author_group,
    authorCount: row.author_count ?? 0,
    authorGroups,
    classification,
  };
}

/** Normalize the `get_government_questions_summary` RPC JSONB output with pt-PT alphabetical order. */
export function normalizeSummaryRpcPayload(raw: unknown): {
  summary: GovernmentQuestionsSummary;
  latestRecordDate: string | null;
} {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Partial<SummaryRpcPayload>;
  const rawTotals = data.totals;
  const byMinistry: MinistryQuestionSummary[] = Array.isArray(data.byMinistry)
    ? [...data.byMinistry].sort((a, b) => a.entityName.localeCompare(b.entityName, 'pt-PT'))
    : [];
  const byGroup: GroupQuestionSummary[] = Array.isArray(data.byGroup)
    ? [...data.byGroup].sort((a, b) => a.group.localeCompare(b.group, 'pt-PT'))
    : [];

  return {
    summary: {
      totals: {
        sent: Number(rawTotals?.sent ?? 0),
        answered: Number(rawTotals?.answered ?? 0),
        awaiting: Number(rawTotals?.awaiting ?? 0),
        overdue: Number(rawTotals?.overdue ?? 0),
        excludedWithdrawn: Number(rawTotals?.excludedWithdrawn ?? 0),
        excludedReturned: Number(rawTotals?.excludedReturned ?? 0),
        excludedUnsent: Number(rawTotals?.excludedUnsent ?? 0),
        medianAnswerDays:
          typeof rawTotals?.medianAnswerDays === 'number' &&
          Number.isFinite(rawTotals.medianAnswerDays)
            ? rawTotals.medianAnswerDays
            : null,
      },
      byMinistry,
      byGroup,
      unattributedEntityCount: Number(data.unattributedEntityCount ?? 0),
    },
    latestRecordDate:
      typeof data.latestRecordDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(data.latestRecordDate)
        ? data.latestRecordDate.slice(0, 10)
        : null,
  };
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

/** Resolve the data date from sync_state or fallback to the latest record date from the summary RPC. */
export function resolveQuestionsDataDate(
  latestRecordDate: string | null | undefined,
  syncedAt: string | null | undefined
): string | null {
  if (syncedAt && /^\d{4}-\d{2}-\d{2}/.test(syncedAt)) {
    return syncedAt.slice(0, 10);
  }
  if (latestRecordDate && /^\d{4}-\d{2}-\d{2}/.test(latestRecordDate)) {
    return latestRecordDate.slice(0, 10);
  }
  return null;
}

/** Format compact author summary ("Ana Costa (PS)", "Ana Costa e mais 8 (IL)", or multi-group). */
export function formatAuthorsSummary(
  item: Pick<
    GovernmentQuestionListItem,
    'firstAuthorName' | 'firstAuthorGroup' | 'authorCount' | 'authorGroups'
  >
): string {
  if (!item.firstAuthorName || item.authorCount <= 0) {
    return 'Autores: sem dados';
  }
  if (item.authorCount === 1) {
    const group = item.firstAuthorGroup ? ` (${item.firstAuthorGroup})` : '';
    return `Autor: ${item.firstAuthorName}${group}`;
  }
  const extra = item.authorCount - 1;
  if (item.authorGroups.length > 1) {
    const firstGroup = item.firstAuthorGroup ? ` (${item.firstAuthorGroup})` : '';
    return `Autores: ${item.firstAuthorName}${firstGroup} e mais ${extra} · Grupos: ${item.authorGroups.join(', ')}`;
  }
  const singleGroup = item.firstAuthorGroup ?? item.authorGroups[0] ?? null;
  return `Autores: ${item.firstAuthorName} e mais ${extra}${singleGroup ? ` (${singleGroup})` : ''}`;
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
