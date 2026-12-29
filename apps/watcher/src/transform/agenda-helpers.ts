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
}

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

/** Decode named and numeric HTML entities once. */
function decodeHtmlEntitiesOnce(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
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
 * Turn Parliament's escaped HTML `InternetText` into compact, readable plain text.
 * Strips `<style>` and `<script>` blocks (some events contain pasted Outlook HTML).
 */
export function extractAgendaSummary(
  internetText: string | null | undefined,
  maxLength = 600
): string | null {
  if (typeof internetText !== 'string' || !internetText.trim()) return null;

  const decoded = decodeHtmlEntities(internetText);
  const withoutBlocks = decoded
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ');

  const plain = withoutBlocks
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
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
 * Returns null if required identifiers/dates are missing.
 */
export function normalizeAgendaEvent(raw: ParliamentAgendaEvent): DbAgendaEvent | null {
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
  const title = cleanString(raw.Title) ?? section ?? 'Evento parlamentar';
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
    subtitle: cleanString(raw.Subtitle),
    event_type: classifyAgendaEventType(raw),
    section,
    section_id: typeof raw.SectionId === 'number' ? raw.SectionId : null,
    theme: cleanString(raw.Theme),
    theme_id: typeof raw.ThemeId === 'number' ? raw.ThemeId : null,
    committee: cleanString(raw.OrgDes),
    location: cleanString(raw.Local),
    meeting_number: cleanString(raw.ReuNumero),
    official_url: normalizeOfficialUrl(raw.Link),
    summary: extractAgendaSummary(raw.InternetText),
    initiative_external_ids: extractInitiativeIds(raw.InternetText, raw.Link),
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

/**
 * Normalize an array, single object, or null/empty agenda payload.
 * Deduplicates by external_id (last entry wins) to keep batch upserts idempotent.
 */
export function normalizeAgendaEvents(rawInput: unknown): DbAgendaEvent[] {
  if (!rawInput) return [];

  const items: unknown[] = Array.isArray(rawInput)
    ? rawInput
    : typeof rawInput === 'object'
      ? [rawInput]
      : [];

  const byId = new Map<number, DbAgendaEvent>();
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const normalized = normalizeAgendaEvent(item as ParliamentAgendaEvent);
    if (normalized) {
      byId.set(normalized.external_id, normalized);
    }
  }

  return [...byId.values()];
}
