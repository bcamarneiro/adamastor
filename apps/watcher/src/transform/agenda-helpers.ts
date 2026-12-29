/**
 * Pure transformation helpers for Parliament's AgendaParlamentar dataset.
 */

export type AgendaEventType = 'plenary' | 'committee' | 'other';

export interface ParliamentAgendaEvent {
  Id?: number | string | null;
  EventStartDate?: string | null;
  EventEndDate?: string | null;
  EventStartTime?: string | null;
  EventEndTime?: string | null;
  AllDayEvent?: boolean | null;
  PostPlenary?: boolean | null;
  Title?: string | null;
  Subtitle?: string | null;
  Section?: string | null;
  SectionId?: number | null;
  Theme?: string | null;
  ThemeId?: number | null;
  OrgDes?: string | null;
  Local?: string | null;
  ReuNumero?: string | null;
  SelNumero?: string | null;
  Link?: string | null;
  InternetText?: string | null;
  LegDes?: string | null;
  OrderValue?: number | null;
  ParlamentGroup?: number | null;
}

export interface DbAgendaEvent {
  external_id: number;
  event_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  all_day: boolean;
  post_plenary: boolean;
  title: string;
  subtitle: string | null;
  event_type: AgendaEventType;
  section: string | null;
  section_id: number | null;
  theme: string | null;
  theme_id: number | null;
  committee: string | null;
  location: string | null;
  meeting_number: string | null;
  official_url: string | null;
  summary: string | null;
  initiative_external_ids: string[];
  legislature: string | null;
  order_value: number;
  updated_at?: string;
}

/**
 * Privacy allowlist: only institutional business themes may retain `summary`,
 * `title`, `subtitle`, and extracted text from `InternetText`.
 * Every other theme (party audiences 14, visits 15, plenary attendance groups 16,
 * or any unknown theme) can carry private citizens' names and must NEVER store
 * free text or personal names.
 */
export const INSTITUTIONAL_SUMMARY_THEME_IDS = new Set<number>([
  1, // Conferência dos Presidentes das Comissões Parlamentares
  2, // Comissões Parlamentares (incl. Subcomissão, Grupo de Trabalho)
  5, // Conferência de Líderes
  7, // Plenário
]);

const INSTITUTIONAL_SUMMARY_THEME_NAMES = new Set<string>([
  'plenario',
  'comissoes parlamentares',
  'conferencia de lideres',
  'conferencia dos presidentes das comissoes parlamentares',
]);

/** ThemeId 13 / SectionId 23 ("Resumo da Calendarização") are month overview tables, not events. */
export const EXCLUDED_THEME_IDS = new Set<number>([13]);
export const EXCLUDED_SECTION_IDS = new Set<number>([23]);

export const MAX_SUMMARY_LENGTH = 20_000;

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  ndash: '–',
  mdash: '—',
  laquo: '«',
  raquo: '»',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  ordm: 'º',
  ordf: 'ª',
  deg: '°',
  euro: '€',
  hellip: '…',
  aacute: 'á',
  agrave: 'à',
  acirc: 'â',
  atilde: 'ã',
  auml: 'ä',
  ccedil: 'ç',
  eacute: 'é',
  egrave: 'è',
  ecirc: 'ê',
  iacute: 'í',
  igrave: 'ì',
  icirc: 'î',
  oacute: 'ó',
  ograve: 'ò',
  ocirc: 'ô',
  otilde: 'õ',
  uacute: 'ú',
  ugrave: 'ù',
  ucirc: 'û',
  uuml: 'ü',
  Aacute: 'Á',
  Agrave: 'À',
  Acirc: 'Â',
  Atilde: 'Ã',
  Ccedil: 'Ç',
  Eacute: 'É',
  Egrave: 'È',
  Ecirc: 'Ê',
  Iacute: 'Í',
  Oacute: 'Ó',
  Ocirc: 'Ô',
  Otilde: 'Õ',
  Uacute: 'Ú',
  Uuml: 'Ü',
};

function safeFromCodePoint(code: number): string {
  // Reject out-of-range code points and UTF-16 lone surrogates instead of throwing RangeError
  if (
    !Number.isInteger(code) ||
    code < 0 ||
    code > 0x10ffff ||
    (code >= 0xd800 && code <= 0xdfff)
  ) {
    return '\uFFFD';
  }
  return String.fromCodePoint(code);
}

/** Decode named and numeric HTML entities once without ever throwing on malformed entities. */
function decodeHtmlEntitiesOnce(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      return safeFromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) {
      return safeFromCodePoint(Number.parseInt(entity.slice(1), 10));
    }
    return NAMED_ENTITIES[entity] ?? full;
  });
}

/**
 * Decode HTML entities up to two passes because Parliament's agenda JSON
 * often wraps HTML-encoded markup inside another layer of entity escaping
 * (e.g. `&lt;p&gt;...&amp;ccedil;...&lt;/p&gt;`).
 */
export function decodeHtmlEntities(input: string): string {
  return decodeHtmlEntitiesOnce(decodeHtmlEntitiesOnce(input));
}

function cleanString(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed.length > 0 ? trimmed : null;
}

function foldAscii(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Today's calendar date (YYYY-MM-DD) in Europe/Lisbon. */
export function todayInLisbon(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Lisbon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** Return true for monthly overview entries ("Resumo da Calendarização") that are not events. */
export function isExcludedAgendaItem(
  item: Pick<ParliamentAgendaEvent, 'ThemeId' | 'Theme' | 'SectionId' | 'Section'>
): boolean {
  if (typeof item.ThemeId === 'number' && EXCLUDED_THEME_IDS.has(item.ThemeId)) return true;
  if (typeof item.SectionId === 'number' && EXCLUDED_SECTION_IDS.has(item.SectionId)) return true;
  const theme = foldAscii(item.Theme ?? '');
  const section = foldAscii(item.Section ?? '');
  return theme === 'resumo da calendarizacao' || section === 'resumo da calendarizacao';
}

/**
 * Privacy allowlist check: only institutional themes (1, 2, 5, 7) may expose free text
 * from `InternetText`, custom `Title`, or `Subtitle`.
 */
export function isInstitutionalSummaryTheme(
  item: Pick<ParliamentAgendaEvent, 'ThemeId' | 'Theme'>
): boolean {
  if (typeof item.ThemeId === 'number') {
    return INSTITUTIONAL_SUMMARY_THEME_IDS.has(item.ThemeId);
  }
  return INSTITUTIONAL_SUMMARY_THEME_NAMES.has(foldAscii(item.Theme ?? ''));
}

/**
 * Parse Parliament agenda date strings ("DD/MM/YYYY" or "YYYY-MM-DD") to ISO "YYYY-MM-DD".
 */
export function parseAgendaDate(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  let year: number;
  let month: number;
  let day: number;

  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (dmy) {
    const [, d, m, y] = dmy;
    if (!d || !m || !y) return null;
    day = Number.parseInt(d, 10);
    month = Number.parseInt(m, 10);
    year = Number.parseInt(y, 10);
  } else {
    const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (!ymd) return null;
    const [, y, m, d] = ymd;
    if (!y || !m || !d) return null;
    year = Number.parseInt(y, 10);
    month = Number.parseInt(m, 10);
    day = Number.parseInt(d, 10);
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Parse Parliament agenda time strings ("HH:MM:SS" or "HH:MM") to "HH:MM:SS".
 * Treats Parliament's 23:59 placeholder as null (no scheduled time).
 */
export function parseAgendaTime(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (!match) return null;
  const [, hStr, mStr, sStr] = match;
  if (!hStr || !mStr) return null;

  const hours = Number.parseInt(hStr, 10);
  const minutes = Number.parseInt(mStr, 10);
  const seconds = sStr ? Number.parseInt(sStr, 10) : 0;

  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  if (hours === 23 && minutes === 59) return null;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Classify an agenda event using Parliament's ThemeId / SectionId and names.
 * - Plenary: ThemeId 7 / SectionId 4 ("Plenário")
 * - Committee: ThemeId 2 ("Comissões Parlamentares", incl. Subcomissão / Grupo de Trabalho)
 * - Other: everything else (Conferência de Líderes, Audiências GP, Visitas, etc.)
 */
export function classifyAgendaEventType(
  item: Pick<ParliamentAgendaEvent, 'SectionId' | 'Section' | 'ThemeId' | 'Theme'>
): AgendaEventType {
  if (item.SectionId === 4 || item.ThemeId === 7) return 'plenary';
  const section = foldAscii(item.Section ?? '');
  const theme = foldAscii(item.Theme ?? '');

  if (section === 'plenario' || theme === 'plenario') return 'plenary';

  if (item.ThemeId === 2 || item.SectionId === 7 || item.SectionId === 10 || item.SectionId === 3) {
    return 'committee';
  }

  if (
    theme.startsWith('comiss') ||
    section.startsWith('comiss') ||
    section.startsWith('subcomiss') ||
    section.startsWith('grupo de trabalho')
  ) {
    return 'committee';
  }

  return 'other';
}

/**
 * Extract official initiative BIDs referenced via `DetalheIniciativa.aspx?BID=<id>`.
 * Explicitly ignores `DetalhePeticao.aspx?BID=...` so petitions are not mixed with initiatives.
 */
export function extractInitiativeIds(
  internetText: string | null | undefined,
  link?: string | null
): string[] {
  const combined = `${decodeHtmlEntitiesOnce(internetText ?? '')} ${link ?? ''}`;
  const regex = /DetalheIniciativa\.aspx\?[^"'\s<>]*?\bBID=(\d+)/gi;
  const seen = new Set<string>();
  const result: string[] = [];

  for (const match of combined.matchAll(regex)) {
    const bid = match[1];
    if (bid && !seen.has(bid)) {
      seen.add(bid);
      result.push(bid);
    }
  }

  return result;
}

/**
 * Turn Parliament's escaped HTML `InternetText` into full plain text (safety cap 20,000 chars).
 * Strips `<style>` and `<script>` blocks (some events contain pasted Outlook HTML).
 */
export function extractAgendaSummary(
  internetText: string | null | undefined,
  maxLength = MAX_SUMMARY_LENGTH
): string | null {
  if (typeof internetText !== 'string' || !internetText.trim()) return null;

  const decoded = decodeHtmlEntities(internetText);
  const withoutBlocks = decoded
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ');

  const plain = withoutBlocks
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!plain) return null;
  if (plain.length <= maxLength) return plain;

  const slice = plain.slice(0, maxLength - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cutoff = lastSpace > maxLength * 0.6 ? lastSpace : slice.length;
  return `${slice.slice(0, cutoff).trimEnd()}…`;
}

function normalizeOfficialUrl(value: string | null | undefined): string | null {
  const cleaned = cleanString(value);
  if (!cleaned) return null;
  return /^https?:\/\//i.test(cleaned) ? cleaned : null;
}

/**
 * Normalize one raw Parliament agenda event into a database row.
 * Returns null if excluded (e.g. ThemeId 13 monthly overview) or missing required fields.
 */
export function normalizeAgendaEvent(raw: ParliamentAgendaEvent): DbAgendaEvent | null {
  if (isExcludedAgendaItem(raw)) return null;

  const externalId =
    typeof raw.Id === 'number'
      ? raw.Id
      : typeof raw.Id === 'string'
        ? Number.parseInt(raw.Id, 10)
        : Number.NaN;
  if (!Number.isInteger(externalId) || externalId <= 0) return null;

  const eventDate = parseAgendaDate(raw.EventStartDate);
  if (!eventDate) return null;

  const section = cleanString(raw.Section);
  const theme = cleanString(raw.Theme);
  const institutional = isInstitutionalSummaryTheme(raw);

  // For non-institutional themes (party audiences, visits, unknown themes),
  // expose ONLY the institutional theme label so no private citizen name can leak
  // through Title, Subtitle, or InternetText.
  const title = institutional
    ? (cleanString(raw.Title) ?? section ?? theme ?? 'Evento parlamentar')
    : (theme ?? section ?? 'Evento parlamentar');
  const subtitle = institutional ? cleanString(raw.Subtitle) : null;
  const summary = institutional ? extractAgendaSummary(raw.InternetText) : null;
  const initiativeIds = institutional ? extractInitiativeIds(raw.InternetText, raw.Link) : [];

  const orderValue =
    typeof raw.OrderValue === 'number' && Number.isFinite(raw.OrderValue) ? raw.OrderValue : 0;

  return {
    external_id: externalId,
    event_date: eventDate,
    end_date: parseAgendaDate(raw.EventEndDate),
    start_time: parseAgendaTime(raw.EventStartTime),
    end_time: parseAgendaTime(raw.EventEndTime),
    all_day: Boolean(raw.AllDayEvent),
    post_plenary: Boolean(raw.PostPlenary),
    title,
    subtitle,
    event_type: classifyAgendaEventType(raw),
    section,
    section_id: typeof raw.SectionId === 'number' ? raw.SectionId : null,
    theme,
    theme_id: typeof raw.ThemeId === 'number' ? raw.ThemeId : null,
    committee: institutional ? cleanString(raw.OrgDes) : null,
    location: cleanString(raw.Local),
    meeting_number: cleanString(raw.ReuNumero),
    official_url: normalizeOfficialUrl(raw.Link),
    summary,
    initiative_external_ids: initiativeIds,
    legislature: cleanString(raw.LegDes),
    order_value: orderValue,
  };
}

/**
 * Parse raw JSON text (stripping UTF-8 BOM if present) and normalize into unique DbAgendaEvent rows.
 */
export function parseAgendaJsonText(rawText: string): DbAgendaEvent[] {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const parsed: unknown = JSON.parse(cleaned);
  return normalizeAgendaEvents(parsed);
}

export interface AgendaPayloadInspection {
  rows: DbAgendaEvent[];
  excludedCount: number;
  parseFailures: number;
  /** Valid numeric external_ids whose items failed to parse in this run (must never be pruned). */
  failedExternalIds: number[];
  /** Count of failed items whose external_id could not be identified (must disable pruning). */
  unidentifiableFailures: number;
}

function parseExternalId(rawId: unknown): number | null {
  const parsed =
    typeof rawId === 'number'
      ? rawId
      : typeof rawId === 'string'
        ? Number.parseInt(rawId, 10)
        : Number.NaN;
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Inspect and normalize an array, single object, or null/empty agenda payload.
 * Tracks excluded ThemeId 13 entries separately from genuine parse failures so
 * rows that fail to parse in a run are never accidentally pruned from the database.
 */
export function inspectAgendaPayload(rawInput: unknown): AgendaPayloadInspection {
  if (!rawInput) {
    return {
      rows: [],
      excludedCount: 0,
      parseFailures: 0,
      failedExternalIds: [],
      unidentifiableFailures: 0,
    };
  }

  const items: unknown[] = Array.isArray(rawInput)
    ? rawInput
    : typeof rawInput === 'object'
      ? [rawInput]
      : [];

  const byId = new Map<number, DbAgendaEvent>();
  let excludedCount = 0;
  let parseFailures = 0;
  let unidentifiableFailures = 0;
  const failedIds = new Set<number>();

  for (const item of items) {
    if (!item || typeof item !== 'object') {
      parseFailures++;
      unidentifiableFailures++;
      continue;
    }

    const raw = item as ParliamentAgendaEvent;
    if (isExcludedAgendaItem(raw)) {
      excludedCount++;
      continue;
    }

    const normalized = normalizeAgendaEvent(raw);
    if (normalized) {
      byId.set(normalized.external_id, normalized);
      failedIds.delete(normalized.external_id);
    } else {
      parseFailures++;
      const extId = parseExternalId(raw.Id);
      if (extId !== null) {
        failedIds.add(extId);
      } else {
        unidentifiableFailures++;
      }
    }
  }

  return {
    rows: [...byId.values()],
    excludedCount,
    parseFailures,
    failedExternalIds: [...failedIds],
    unidentifiableFailures,
  };
}

/**
 * Normalize an array, single object, or null/empty agenda payload.
 * Deduplicates by external_id (last entry wins) to keep batch upserts idempotent.
 */
export function normalizeAgendaEvents(rawInput: unknown): DbAgendaEvent[] {
  return inspectAgendaPayload(rawInput).rows;
}
