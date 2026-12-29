/**
 * Pure classification and counting rules for "Perguntas ao Governo".
 *
 * Shared by the watcher pipeline and the web application so both apply the exact
 * same definitions without divergence.
 *
 * Rules:
 * - Only records with Tipo = "Pergunta" enter these counts.
 * - Counts are per addressee (Destinatario).
 * - Withdrawn (retirado) and returned (devolvido) addressees are excluded from
 *   sent/answered/overdue totals and counted separately as exclusions.
 * - An addressee without a sent date (dataEnvio) is excluded from sent totals.
 * - Default deadline is 30 calendar days after sentAt (dataEnvio).
 * - When extended (prorrogado), the deadline extends to extensionDays (default 30)
 *   after extendedAt (dataProrrogacao), or sentAt + 30 + extensionDays when
 *   extendedAt is absent, never earlier than the base 30-day deadline.
 * - "overdue" = unanswered and asOfDate > deadlineDate.
 * - Answer content is never evaluated; only presence and date of answer count.
 * - Group totals count distinct counted questions with at least one author from
 *   that parliamentary group.
 */

export const QUESTION_ANSWER_DEADLINE_DAYS = 30;
export const DEFAULT_EXTENSION_DAYS = 30;

export const PARLAMENTO_QUESTIONS_SOURCE_URL =
  'https://www.parlamento.pt/Cidadania/Paginas/DAPerguntasRequerimentos.aspx';

export function questionOfficialUrl(externalId: string): string {
  return `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=${encodeURIComponent(externalId)}`;
}

export type ActiveQuestionStatus = 'answered' | 'awaiting' | 'overdue';
export type ExcludedQuestionStatus = 'withdrawn' | 'returned' | 'unsent';
export type QuestionAddresseeStatus = ActiveQuestionStatus | ExcludedQuestionStatus;

export interface QuestionAddresseeInput {
  questionId: string;
  entityName: string | null;
  sentAt: string | null;
  isExtended: boolean;
  extendedAt: string | null;
  extensionDays: number | null;
  answeredAt: string | null;
  isWithdrawn: boolean;
  isReturned: boolean;
  /** Parliamentary groups of the question's authors (may contain duplicates). */
  authorGroups?: string[];
}

export interface AddresseeClassification {
  status: QuestionAddresseeStatus;
  /** True when included in sent / answered / awaiting / overdue counts. */
  counted: boolean;
  deadlineDate: string | null;
  /** Whole calendar days from sentAt to answeredAt (null if unanswered or invalid). */
  answerDays: number | null;
  /** Whole calendar days elapsed since sentAt (only for unanswered counted items). */
  daysWaiting: number | null;
  /** Whole calendar days past deadlineDate (only for overdue items). */
  daysOverdue: number | null;
}

export interface QuestionSummaryTotals {
  sent: number;
  answered: number;
  awaiting: number;
  overdue: number;
  excludedWithdrawn: number;
  excludedReturned: number;
  excludedUnsent: number;
  medianAnswerDays: number | null;
}

export interface MinistryQuestionSummary {
  entityName: string;
  sent: number;
  answered: number;
  awaiting: number;
  overdue: number;
  medianAnswerDays: number | null;
}

export interface GroupQuestionSummary {
  group: string;
  /** Distinct counted questions with at least one author from this parliamentary group. */
  questions: number;
}

export interface GovernmentQuestionsSummary {
  totals: QuestionSummaryTotals;
  /** Sorted alphabetically (pt-PT) by entityName. */
  byMinistry: MinistryQuestionSummary[];
  /** Sorted alphabetically (pt-PT) by parliamentary group acronym. */
  byGroup: GroupQuestionSummary[];
  /** Counted addressees whose entityName is missing in the official source. */
  unattributedEntityCount: number;
}

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;

/** Parse the YYYY-MM-DD prefix of an ISO date string into UTC epoch milliseconds. */
export function parseIsoDateUtc(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

/** Format UTC epoch milliseconds as YYYY-MM-DD. */
function formatIsoDateUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Whole calendar days from startIso to endIso (positive when endIso > startIso). */
export function daysBetweenIsoDates(
  startIso: string | null | undefined,
  endIso: string | null | undefined
): number | null {
  const startMs = parseIsoDateUtc(startIso);
  const endMs = parseIsoDateUtc(endIso);
  if (startMs === null || endMs === null) return null;
  return Math.round((endMs - startMs) / MS_PER_DAY);
}

/** Add whole calendar days to a YYYY-MM-DD date. */
export function addDaysToIsoDate(startIso: string | null | undefined, days: number): string | null {
  const startMs = parseIsoDateUtc(startIso);
  if (startMs === null) return null;
  return formatIsoDateUtc(startMs + days * MS_PER_DAY);
}

/**
 * Compute the reply deadline (YYYY-MM-DD) for a question addressee.
 *
 * Base deadline: sentAt + 30 days.
 * When extended: max(baseDeadline, extendedAt + extensionDays), or
 * sentAt + 30 + extensionDays if extendedAt is missing.
 */
export function computeQuestionDeadline(
  input: Pick<QuestionAddresseeInput, 'sentAt' | 'isExtended' | 'extendedAt' | 'extensionDays'>
): string | null {
  const sentMs = parseIsoDateUtc(input.sentAt);
  if (sentMs === null) return null;

  const baseMs = sentMs + QUESTION_ANSWER_DEADLINE_DAYS * MS_PER_DAY;
  if (!input.isExtended) return formatIsoDateUtc(baseMs);

  const extDays =
    typeof input.extensionDays === 'number' &&
    Number.isFinite(input.extensionDays) &&
    input.extensionDays > 0
      ? Math.floor(input.extensionDays)
      : DEFAULT_EXTENSION_DAYS;

  const extendedMs = parseIsoDateUtc(input.extendedAt);
  if (extendedMs !== null) {
    const candidateMs = extendedMs + extDays * MS_PER_DAY;
    return formatIsoDateUtc(Math.max(baseMs, candidateMs));
  }

  return formatIsoDateUtc(baseMs + extDays * MS_PER_DAY);
}

/** Classify a single addressee record as of `asOfIso` (YYYY-MM-DD). */
export function classifyQuestionAddressee(
  input: QuestionAddresseeInput,
  asOfIso: string
): AddresseeClassification {
  if (input.isWithdrawn) {
    return {
      status: 'withdrawn',
      counted: false,
      deadlineDate: null,
      answerDays: null,
      daysWaiting: null,
      daysOverdue: null,
    };
  }

  if (input.isReturned) {
    return {
      status: 'returned',
      counted: false,
      deadlineDate: null,
      answerDays: null,
      daysWaiting: null,
      daysOverdue: null,
    };
  }

  if (parseIsoDateUtc(input.sentAt) === null) {
    return {
      status: 'unsent',
      counted: false,
      deadlineDate: null,
      answerDays: null,
      daysWaiting: null,
      daysOverdue: null,
    };
  }

  const deadlineDate = computeQuestionDeadline(input);

  if (parseIsoDateUtc(input.answeredAt) !== null) {
    const diff = daysBetweenIsoDates(input.sentAt, input.answeredAt);
    return {
      status: 'answered',
      counted: true,
      deadlineDate,
      answerDays: diff !== null && diff >= 0 ? diff : null,
      daysWaiting: null,
      daysOverdue: null,
    };
  }

  const rawWaiting = daysBetweenIsoDates(input.sentAt, asOfIso);
  const daysWaiting = rawWaiting !== null ? Math.max(0, rawWaiting) : null;
  const daysPastDeadline = daysBetweenIsoDates(deadlineDate, asOfIso);

  if (daysPastDeadline !== null && daysPastDeadline > 0) {
    return {
      status: 'overdue',
      counted: true,
      deadlineDate,
      answerDays: null,
      daysWaiting,
      daysOverdue: daysPastDeadline,
    };
  }

  return {
    status: 'awaiting',
    counted: true,
    deadlineDate,
    answerDays: null,
    daysWaiting,
    daysOverdue: null,
  };
}

/** Median of a numeric array, or null when empty (never zero for unknown). */
export function computeMedian(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? null;
  const low = sorted[mid - 1];
  const high = sorted[mid];
  if (low === undefined || high === undefined) return null;
  return (low + high) / 2;
}

/**
 * Summarize a list of question addressee records into overall totals,
 * per-ministry summaries (sorted alphabetically), and per-group question counts
 * (distinct counted questions with at least one author from that group).
 */
export function summarizeGovernmentQuestions(
  items: readonly QuestionAddresseeInput[],
  asOfIso: string
): GovernmentQuestionsSummary {
  let sent = 0;
  let answered = 0;
  let awaiting = 0;
  let overdue = 0;
  let excludedWithdrawn = 0;
  let excludedReturned = 0;
  let excludedUnsent = 0;
  let unattributedEntityCount = 0;

  const allAnswerDays: number[] = [];

  const ministryBuckets = new Map<
    string,
    { sent: number; answered: number; awaiting: number; overdue: number; answerDays: number[] }
  >();
  const groupQuestions = new Map<string, Set<string>>();

  for (const item of items) {
    const result = classifyQuestionAddressee(item, asOfIso);

    if (!result.counted) {
      if (result.status === 'withdrawn') excludedWithdrawn++;
      else if (result.status === 'returned') excludedReturned++;
      else excludedUnsent++;
      continue;
    }

    sent++;
    if (result.status === 'answered') {
      answered++;
      if (result.answerDays !== null) allAnswerDays.push(result.answerDays);
    } else if (result.status === 'overdue') {
      overdue++;
    } else {
      awaiting++;
    }

    const entity = item.entityName?.trim() || null;
    if (entity) {
      let bucket = ministryBuckets.get(entity);
      if (!bucket) {
        bucket = { sent: 0, answered: 0, awaiting: 0, overdue: 0, answerDays: [] };
        ministryBuckets.set(entity, bucket);
      }
      bucket.sent++;
      if (result.status === 'answered') {
        bucket.answered++;
        if (result.answerDays !== null) bucket.answerDays.push(result.answerDays);
      } else if (result.status === 'overdue') {
        bucket.overdue++;
      } else {
        bucket.awaiting++;
      }
    } else {
      unattributedEntityCount++;
    }

    if (item.authorGroups) {
      for (const rawGroup of item.authorGroups) {
        const group = rawGroup.trim();
        if (!group) continue;
        let qSet = groupQuestions.get(group);
        if (!qSet) {
          qSet = new Set();
          groupQuestions.set(group, qSet);
        }
        qSet.add(item.questionId);
      }
    }
  }

  const byMinistry: MinistryQuestionSummary[] = [...ministryBuckets.entries()]
    .map(([entityName, b]) => ({
      entityName,
      sent: b.sent,
      answered: b.answered,
      awaiting: b.awaiting,
      overdue: b.overdue,
      medianAnswerDays: computeMedian(b.answerDays),
    }))
    .sort((a, b) => a.entityName.localeCompare(b.entityName, 'pt-PT'));

  const byGroup: GroupQuestionSummary[] = [...groupQuestions.entries()]
    .map(([group, qSet]) => ({
      group,
      questions: qSet.size,
    }))
    .sort((a, b) => a.group.localeCompare(b.group, 'pt-PT'));

  return {
    totals: {
      sent,
      answered,
      awaiting,
      overdue,
      excludedWithdrawn,
      excludedReturned,
      excludedUnsent,
      medianAnswerDays: computeMedian(allAnswerDays),
    },
    byMinistry,
    byGroup,
    unattributedEntityCount,
  };
}
