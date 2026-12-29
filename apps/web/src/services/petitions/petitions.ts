export interface PetitionDocument {
  title: string;
  type: string | null;
  date: string | null;
  url: string;
}

export interface PetitionLink {
  title: string;
  date: string | null;
  url: string;
}

export interface PetitionHearing {
  id: string | null;
  date: string | null;
  title: string;
  entities: string | null;
  type: string | null;
}

export interface PetitionFinalReport {
  date: string | null;
  vote_date: string | null;
  result: string | null;
  unanimous: boolean | null;
  title: string | null;
  url: string | null;
}

/**
 * List representation of a petition.
 * Intentionally excludes `author`: private citizens must never be listed or searchable.
 */
export interface PetitionListItem {
  id: string;
  external_id: string;
  number: string;
  session: string | null;
  legislature: number;
  legislature_roman: string;
  subject: string;
  status: string;
  entered_at: string | null;
  signatures: number | null;
  initial_signatures: number | null;
  debate_at: string | null;
  archived_at: string | null;
}

/** Full detail representation, shown only on the petition's own page. */
export interface PetitionDetail extends PetitionListItem {
  author?: string | null;
  text_url: string | null;
  observations: string | null;
  originated_initiative_external_ids: string[];
  documents: PetitionDocument[];
  links: PetitionLink[];
}

/**
 * Whether to request and display the petitioner (`author`) on a petition's own page.
 * Kept off by default so private citizens' names are not rendered; the `petitions.author`
 * column remains in the database so the owner can turn this on later without a migration.
 */
export const SHOW_PETITION_AUTHOR = false;

export interface PetitionCommitteeStep {
  id: string;
  petition_id: string;
  committee_external_id: string;
  committee_name: string;
  committee_number: string | null;
  step_order: number;
  status: string | null;
  referred_at: string | null;
  admitted_at: string | null;
  reopened_at: string | null;
  sent_to_par_at: string | null;
  archived_at: string | null;
  hearings: PetitionHearing[];
  final_reports: PetitionFinalReport[];
  documents: PetitionDocument[];
}

export interface OriginatedInitiative {
  external_id: string;
  number: string | null;
  type: string | null;
  title: string | null;
  status: string | null;
}

export interface PetitionFactRow {
  status: string | null;
  entered_at: string | null;
  archived_at: string | null;
  updated_at?: string | null;
}

export interface PetitionFacts {
  total: number;
  byStatus: Array<{ status: string; count: number }>;
  medianDaysToArchive: number | null;
  archivedWithDatesCount: number;
  years: number[];
  latestUpdatedAt: string | null;
}

export type TimelineEventKind =
  | 'entered'
  | 'referred'
  | 'admitted'
  | 'reopened'
  | 'hearing'
  | 'report'
  | 'sent_to_par'
  | 'archived'
  | 'debate';

export interface PetitionTimelineEvent {
  id: string;
  kind: TimelineEventKind;
  date: string | null;
  label: string;
  detail?: string;
  url?: string;
  urlLabel?: string;
  daysSincePrevious: number | null;
  daysSinceEntry: number | null;
}

export const PETITIONS_OPEN_DATA_URL =
  'https://www.parlamento.pt/Cidadania/Paginas/DAPeticoes.aspx';

export function officialPetitionUrl(externalId: string): string {
  return `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePeticao.aspx?BID=${encodeURIComponent(externalId)}`;
}

export interface PetitionStatusOption {
  value: string | null;
  param: string;
  label: string;
}

/**
 * Neutral lifecycle states published by Parliament.
 * `param` is the URL query slug used in `/peticoes?estado=...`.
 */
export const PETITION_STATUS_OPTIONS: PetitionStatusOption[] = [
  { value: null, param: '', label: 'Todos os estados' },
  {
    value: 'Aguarda deliberação sobre a sua admissibilidade',
    param: 'aguarda-admissibilidade',
    label: 'Aguarda admissibilidade',
  },
  { value: 'Em apreciação', param: 'em-apreciacao', label: 'Em apreciação' },
  {
    value: 'Proposta para apreciação em plenário',
    param: 'proposta-plenario',
    label: 'Proposta para plenário',
  },
  { value: 'Concluída', param: 'concluida', label: 'Concluída' },
  {
    value: 'Retirada a pedido do Peticionário',
    param: 'retirada',
    label: 'Retirada',
  },
];

const STATUS_ORDER = new Map(
  PETITION_STATUS_OPTIONS.filter((o) => o.value !== null).map((o, idx) => [o.value as string, idx])
);

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Detect Supabase/PostgREST errors caused by the petitions table not existing yet
 * (for example, before the migration is applied).
 */
export function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; status?: unknown; message?: unknown; details?: unknown };
  const code = typeof err.code === 'string' ? err.code : '';
  const status = typeof err.status === 'number' ? err.status : null;
  const message = `${typeof err.message === 'string' ? err.message : ''} ${
    typeof err.details === 'string' ? err.details : ''
  }`.toLowerCase();

  if (code === '42P01' || code === 'PGRST205' || code === 'PGRST204') return true;
  if (status === 404) return true;
  return (
    message.includes('does not exist') ||
    message.includes('could not find the table') ||
    message.includes('schema cache')
  );
}

function parseIsoDayUtc(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(ms) ? ms : null;
}

/** Exact calendar-day difference between two ISO dates (YYYY-MM-DD), or null if invalid/reversed. */
export function daysBetweenIso(
  startIso: string | null | undefined,
  endIso: string | null | undefined
): number | null {
  const start = parseIsoDayUtc(startIso);
  const end = parseIsoDayUtc(endIso);
  if (start === null || end === null || end < start) return null;
  return Math.round((end - start) / DAY_MS);
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Compute top-of-page factual counts and median entry-to-archive duration.
 * Returns null when no petition rows exist, so the UI shows "sem dados" rather than zero.
 */
export function computePetitionFacts(rows: PetitionFactRow[]): PetitionFacts | null {
  if (rows.length === 0) return null;

  const statusCounts = new Map<string, number>();
  const archiveDurations: number[] = [];
  const yearSet = new Set<number>();
  let latestUpdatedMs = Number.NEGATIVE_INFINITY;
  let latestUpdatedAt: string | null = null;

  for (const row of rows) {
    const status = row.status?.trim() || 'Sem estado';
    statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);

    if (row.entered_at) {
      const year = Number.parseInt(row.entered_at.slice(0, 4), 10);
      if (Number.isFinite(year) && year >= 1975) yearSet.add(year);
    }

    const duration = daysBetweenIso(row.entered_at, row.archived_at);
    if (duration !== null) archiveDurations.push(duration);

    if (row.updated_at) {
      const ms = Date.parse(row.updated_at);
      if (Number.isFinite(ms) && ms > latestUpdatedMs) {
        latestUpdatedMs = ms;
        latestUpdatedAt = row.updated_at;
      }
    }
  }

  const byStatus = [...statusCounts.entries()]
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => {
      const orderA = STATUS_ORDER.get(a.status);
      const orderB = STATUS_ORDER.get(b.status);
      if (orderA !== undefined && orderB !== undefined) return orderA - orderB;
      if (orderA !== undefined) return -1;
      if (orderB !== undefined) return 1;
      return a.status.localeCompare(b.status, 'pt');
    });

  return {
    total: rows.length,
    byStatus,
    medianDaysToArchive: median(archiveDurations),
    archivedWithDatesCount: archiveDurations.length,
    years: [...yearSet].sort((a, b) => b - a),
    latestUpdatedAt,
  };
}

const KIND_ORDER: Record<TimelineEventKind, number> = {
  entered: 0,
  referred: 1,
  admitted: 2,
  reopened: 3,
  hearing: 4,
  report: 5,
  sent_to_par: 6,
  archived: 7,
  debate: 8,
};

function formatIsoDatesInText(text: string): string {
  return text.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1');
}

/**
 * Remove the redundant ISO date prefix ("Audição em YYYY-MM-DD ...") when the
 * timeline step already shows the date, and convert any remaining ISO dates to dd/mm/yyyy.
 */
export function formatHearingTitle(title: string, stepDate: string | null): string {
  const trimmed = title.trim();
  const stripped = stepDate
    ? trimmed
        .replace(/^Audi[cç][aã]o\s+em\s+\d{4}-\d{2}-\d{2}\s+com\s+/i, 'Audição com ')
        .replace(/^Audi[cç][aã]o\s+em\s+\d{4}-\d{2}-\d{2}\b\s*/i, '')
    : trimmed;

  return formatIsoDatesInText(stripped.trim());
}

function formatReportDetail(committeeName: string, report: PetitionFinalReport): string {
  const parts: string[] = [committeeName];
  if (report.result) {
    parts.push(report.unanimous === true ? `${report.result} por unanimidade` : report.result);
  }
  return parts.join(' — ');
}

/**
 * Build a plain chronological timeline for a petition and its committee steps,
 * including days elapsed between consecutive dated steps and from entry.
 */
export function buildPetitionTimeline(
  petition: Pick<PetitionDetail, 'external_id' | 'entered_at' | 'debate_at'>,
  steps: PetitionCommitteeStep[]
): PetitionTimelineEvent[] {
  const raw: Array<
    Omit<PetitionTimelineEvent, 'daysSincePrevious' | 'daysSinceEntry'> & { seq: number }
  > = [];
  let seq = 0;

  if (petition.entered_at) {
    raw.push({
      id: `entered-${petition.external_id}`,
      kind: 'entered',
      date: petition.entered_at,
      label: 'Entrada na Assembleia da República',
      seq: seq++,
    });
  }

  const orderedSteps = [...steps].sort((a, b) => a.step_order - b.step_order);

  for (const step of orderedSteps) {
    const prefix = `step-${step.step_order}-${step.committee_external_id}`;

    if (step.referred_at) {
      raw.push({
        id: `${prefix}-referred`,
        kind: 'referred',
        date: step.referred_at,
        label: 'Baixa à comissão',
        detail: step.committee_name,
        seq: seq++,
      });
    }

    if (step.admitted_at) {
      raw.push({
        id: `${prefix}-admitted`,
        kind: 'admitted',
        date: step.admitted_at,
        label: 'Admitida em comissão',
        detail: step.committee_name,
        seq: seq++,
      });
    }

    if (step.reopened_at && step.reopened_at !== step.admitted_at) {
      raw.push({
        id: `${prefix}-reopened`,
        kind: 'reopened',
        date: step.reopened_at,
        label: 'Reaberta em comissão',
        detail: step.committee_name,
        seq: seq++,
      });
    }

    for (const [idx, hearing] of (step.hearings ?? []).entries()) {
      const hearingTitle = formatHearingTitle(hearing.title, hearing.date);
      raw.push({
        id: `${prefix}-hearing-${hearing.id ?? idx}`,
        kind: 'hearing',
        date: hearing.date,
        label: 'Audição em comissão',
        detail: hearingTitle ? `${hearingTitle} (${step.committee_name})` : step.committee_name,
        seq: seq++,
      });
    }

    for (const [idx, report] of (step.final_reports ?? []).entries()) {
      raw.push({
        id: `${prefix}-report-${idx}`,
        kind: 'report',
        date: report.date ?? report.vote_date,
        label: 'Relatório final',
        detail: formatReportDetail(step.committee_name, report),
        url: report.url ?? undefined,
        urlLabel: report.url ? report.title || 'Ver relatório final (PDF)' : undefined,
        seq: seq++,
      });
    }

    if (step.sent_to_par_at) {
      raw.push({
        id: `${prefix}-sent-to-par`,
        kind: 'sent_to_par',
        date: step.sent_to_par_at,
        label: 'Envio ao Presidente da Assembleia da República',
        detail: step.committee_name,
        seq: seq++,
      });
    }

    if (step.archived_at) {
      raw.push({
        id: `${prefix}-archived`,
        kind: 'archived',
        date: step.archived_at,
        label: 'Arquivo em comissão',
        detail: step.committee_name,
        seq: seq++,
      });
    }
  }

  if (petition.debate_at) {
    raw.push({
      id: `debate-${petition.external_id}`,
      kind: 'debate',
      date: petition.debate_at,
      label: 'Debate em plenário',
      seq: seq++,
    });
  }

  raw.sort((a, b) => {
    if (a.date && b.date) {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return cmp;
    } else if (a.date) {
      return -1;
    } else if (b.date) {
      return 1;
    }
    const kindDiff = KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
    if (kindDiff !== 0) return kindDiff;
    return a.seq - b.seq;
  });

  let previousDate: string | null = null;
  return raw.map(({ seq: _seq, ...item }) => {
    const daysSincePrevious =
      item.date && previousDate ? daysBetweenIso(previousDate, item.date) : null;
    const daysSinceEntry =
      item.date && petition.entered_at && item.kind !== 'entered'
        ? daysBetweenIso(petition.entered_at, item.date)
        : null;
    if (item.date) previousDate = item.date;

    return {
      ...item,
      daysSincePrevious,
      daysSinceEntry,
    };
  });
}

export function formatPetitionCode(
  petition: Pick<PetitionListItem, 'number' | 'legislature_roman' | 'session'>
): string {
  const base = `Petição n.º ${petition.number}/${petition.legislature_roman}`;
  return petition.session ? `${base}/${petition.session}` : base;
}

export function formatSignatures(count: number | null): string {
  if (count === null) return 'sem dados';
  return new Intl.NumberFormat('pt-PT').format(count);
}

export function formatSignaturesLabel(count: number | null): string {
  if (count === null) return 'Assinaturas: sem dados';
  const formatted = formatSignatures(count);
  return `${formatted} ${count === 1 ? 'assinatura' : 'assinaturas'}`;
}

export function formatDurationDays(days: number | null): string {
  if (days === null) return 'sem dados';
  if (days === 0) return 'no mesmo dia';
  return `${days} ${days === 1 ? 'dia' : 'dias'}`;
}

export function formatElapsedSincePrevious(days: number | null): string | null {
  if (days === null) return null;
  if (days === 0) return 'no mesmo dia';
  return `${days} ${days === 1 ? 'dia' : 'dias'} depois`;
}
