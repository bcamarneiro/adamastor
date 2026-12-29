/**
 * Pure domain helpers for the parliamentary agenda.
 * All date/time display, week bounds, and grouping run in Europe/Lisbon time.
 */

export type AgendaEventType = 'plenary' | 'committee' | 'other';

export interface AgendaEvent {
  external_id: number;
  event_date: string; // YYYY-MM-DD (Europe/Lisbon local date)
  end_date: string | null;
  start_time: string | null; // HH:MM:SS
  end_time: string | null; // HH:MM:SS
  all_day: boolean;
  post_plenary: boolean;
  title: string;
  subtitle: string | null;
  event_type: AgendaEventType;
  section: string | null;
  committee: string | null;
  location: string | null;
  meeting_number: string | null;
  official_url: string | null;
  /** Lightweight excerpt returned by paginated list queries (<= 320 chars + ellipsis). */
  summary_excerpt: string | null;
  /** True when the full plain-text summary is longer than `summary_excerpt`. */
  has_more_summary: boolean;
  /** Full summary (fetched on demand when expanded or during .ics export). */
  summary?: string | null;
  initiative_external_ids: string[];
  legislature: string | null;
  order_value: number;
}

export interface AgendaInitiativeRef {
  external_id: string;
  type: string | null;
  number: string | null;
  title: string;
}

export interface AgendaSyncStatus {
  lastSyncedAt: Date | null;
  lastChangedAt: Date | null;
  /** Days since the last sync check (`last_synced_at`). */
  syncAgeDays: number | null;
  /** True when `last_synced_at` is more than 3 days ago. */
  isSyncStale: boolean;
  /** Days since the source file content last changed (`last_changed_at`). */
  unchangedDays: number | null;
  /** True when the source file has been unchanged for more than 7 days. */
  isStale: boolean;
}

export interface AgendaDayGroup {
  date: string;
  events: AgendaEvent[];
}

export interface WeekBounds {
  monday: string;
  sunday: string;
}

export const AGENDA_OFFICIAL_URL = 'https://agenda.parlamento.pt/';
export const AGENDA_OPEN_DATA_URL =
  'https://www.parlamento.pt/Cidadania/Paginas/DABoletimInformativo.aspx';
export const AGENDA_TIMEZONE = 'Europe/Lisbon';
export const AGENDA_STALE_AFTER_DAYS = 7;
export const AGENDA_SYNC_STALE_AFTER_DAYS = 3;

/** Lightweight column list for paginated listings — deliberately omits full `summary`. */
export const AGENDA_LIST_COLUMNS =
  'external_id, event_date, end_date, start_time, end_time, all_day, post_plenary, title, subtitle, event_type, section, committee, location, meeting_number, official_url, summary_excerpt, has_more_summary, initiative_external_ids, legislature, order_value';

/** Full column list used when exporting an `.ics` calendar for a week. */
export const AGENDA_EXPORT_COLUMNS = `${AGENDA_LIST_COLUMNS}, summary`;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Today's calendar date (YYYY-MM-DD) in Europe/Lisbon. */
export function todayInLisbon(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: AGENDA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** Current wall-clock time (HH:MM:SS) in Europe/Lisbon. */
export function nowTimeInLisbon(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: AGENDA_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const second = parts.find((p) => p.type === 'second')?.value ?? '00';
  return `${hour}:${minute}:${second}`;
}

/**
 * Return true when an agenda event has already taken place in Europe/Lisbon time.
 * Earlier calendar days are always past; on the same day, an event is only marked
 * past if the source provided a genuine end_time (not 23:59) that has already passed.
 */
export function isAgendaEventPastInLisbon(
  event: Pick<AgendaEvent, 'event_date' | 'end_time'>,
  todayIso: string,
  nowTimeLisbon?: string
): boolean {
  if (event.event_date < todayIso) return true;
  if (event.event_date > todayIso) return false;
  const endHhmm = hhmm(event.end_time);
  if (!endHhmm || !nowTimeLisbon) return false;
  return nowTimeLisbon.slice(0, 5) > endHhmm;
}

/** Add `days` calendar days to an ISO date string (YYYY-MM-DD). */
export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${String(dt.getUTCFullYear()).padStart(4, '0')}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

/** Monday–Sunday week bounds (ISO dates) containing `isoDate` (Europe/Lisbon calendar day). */
export function lisbonWeekBounds(isoDate: string): WeekBounds {
  const [y, m, d] = isoDate.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday, 1 = Monday ... 6 = Saturday
  const daysSinceMonday = (weekday + 6) % 7;
  const monday = addDaysIso(isoDate, -daysSinceMonday);
  return { monday, sunday: addDaysIso(monday, 6) };
}

function isoDateToNoonUtc(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

function capitalizeFirst(value: string): string {
  return value ? value[0].toLocaleUpperCase('pt-PT') + value.slice(1) : value;
}

/**
 * Day heading in European Portuguese, anchored in Europe/Lisbon.
 * E.g. "Hoje · terça-feira, 29 de dezembro de 2026" or "Quarta-feira, 6 de janeiro de 2027".
 */
export function formatLisbonDayHeading(isoDate: string, todayIso: string): string {
  const formatted = new Intl.DateTimeFormat('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: AGENDA_TIMEZONE,
  }).format(isoDateToNoonUtc(isoDate));

  if (isoDate === todayIso) return `Hoje · ${formatted}`;
  if (isoDate === addDaysIso(todayIso, 1)) return `Amanhã · ${formatted}`;
  if (isoDate === addDaysIso(todayIso, -1)) return `Ontem · ${formatted}`;
  return capitalizeFirst(formatted);
}

/** Full date in European Portuguese, e.g. "6 de janeiro de 2027". */
export function formatLisbonDate(isoDate: string): string {
  return new Intl.DateTimeFormat('pt-PT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: AGENDA_TIMEZONE,
  }).format(isoDateToNoonUtc(isoDate));
}

/** Compact day/month label for week ranges, e.g. "6 jan". */
const SHORT_MONTHS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

/**
 * "4 de jan" for a YYYY-MM-DD date. Written by hand: `Intl` with a short month
 * gives "4/01" or "4 de jan." depending on the browser's locale data.
 */
export function formatLisbonCompactDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  const month = match ? SHORT_MONTHS[Number(match[2]) - 1] : undefined;
  if (!match || !month) return isoDate;
  return `${Number(match[3])} de ${month}`;
}

function hhmm(time: string | null | undefined): string | null {
  if (!time) return null;
  const match = /^(\d{2}):(\d{2})/.exec(time);
  if (!match) return null;
  const formatted = `${match[1]}:${match[2]}`;
  // Treat Parliament's 23:59 sentinel as unscheduled / no time
  return formatted === '23:59' ? null : formatted;
}

/**
 * Format event time explicitly in Europe/Lisbon time.
 * Treats both 23:59 start and 23:59 end as unscheduled/open-ended.
 */
export function formatEventTimeLisbon(
  event: Pick<AgendaEvent, 'start_time' | 'end_time' | 'all_day' | 'post_plenary'>
): string {
  if (event.all_day) {
    return 'Todo o dia (hora de Lisboa)';
  }

  const start = hhmm(event.start_time);
  if (!start) {
    return event.post_plenary ? 'Após o plenário (hora de Lisboa)' : 'Sem hora marcada';
  }

  const end = hhmm(event.end_time);
  const hasRealEnd = end !== null && end > start;
  const range = hasRealEnd ? `${start}–${end}` : start;
  const suffix = event.post_plenary ? ' · após o plenário' : '';

  return `${range} (hora de Lisboa)${suffix}`;
}

/** Singular category label shown next to an event. */
export function eventTypeBadge(type: AgendaEventType): string {
  if (type === 'plenary') return 'Plenário';
  if (type === 'committee') return 'Comissão';
  return 'Outro';
}

/** Official source link for an event, falling back to agenda.parlamento.pt. */
export function officialAgendaUrl(event: Pick<AgendaEvent, 'official_url'>): string {
  return event.official_url || AGENDA_OFFICIAL_URL;
}

/** Direct official page on parlamento.pt for an initiative BID. */
export function officialInitiativeUrl(externalId: string): string {
  return `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${encodeURIComponent(externalId)}`;
}

/**
 * Ordering within a single day:
 * plenary sessions first, then all other events by start time (unscheduled times last),
 * then source order_value and external_id.
 */
export function compareAgendaEventsWithinDay(a: AgendaEvent, b: AgendaEvent): number {
  const aPlenary = a.event_type === 'plenary' ? 0 : 1;
  const bPlenary = b.event_type === 'plenary' ? 0 : 1;
  if (aPlenary !== bPlenary) return aPlenary - bPlenary;

  const aTime = hhmm(a.start_time) ?? '99:99';
  const bTime = hhmm(b.start_time) ?? '99:99';
  if (aTime !== bTime) return aTime.localeCompare(bTime);

  if (a.order_value !== b.order_value) return a.order_value - b.order_value;
  return a.external_id - b.external_id;
}

/** Group events by day (`event_date`) and order within each day plenary-first then by time. */
export function groupAgendaByDay(
  events: AgendaEvent[],
  direction: 'asc' | 'desc' = 'asc'
): AgendaDayGroup[] {
  const map = new Map<string, AgendaEvent[]>();

  for (const event of events) {
    const bucket = map.get(event.event_date);
    if (bucket) bucket.push(event);
    else map.set(event.event_date, [event]);
  }

  const dates = [...map.keys()].sort((a, b) =>
    direction === 'asc' ? a.localeCompare(b) : b.localeCompare(a)
  );

  return dates.map((date) => ({
    date,
    events: (map.get(date) ?? []).slice().sort(compareAgendaEventsWithinDay),
  }));
}

/**
 * Determine the Monday–Sunday Lisbon week to export on `/agenda`:
 * - Upcoming mode: current Monday–Sunday week if it has at least one shown event;
 *   otherwise Monday–Sunday of the first scheduled event shown.
 * - Past mode: Monday–Sunday of the most recent shown past event.
 */
export function getExportWeekBounds(
  events: Pick<AgendaEvent, 'event_date'>[],
  todayIso: string,
  mode: 'upcoming' | 'past' = 'upcoming'
): WeekBounds {
  const currentWeek = lisbonWeekBounds(todayIso);
  if (events.length === 0) return currentWeek;

  if (mode === 'past') {
    const latest = events.reduce(
      (max, ev) => (ev.event_date > max ? ev.event_date : max),
      events[0].event_date
    );
    return lisbonWeekBounds(latest);
  }

  const hasEventThisWeek = events.some(
    (ev) => ev.event_date >= currentWeek.monday && ev.event_date <= currentWeek.sunday
  );
  if (hasEventThisWeek) return currentWeek;

  const earliest = events.reduce(
    (min, ev) => (ev.event_date < min ? ev.event_date : min),
    events[0].event_date
  );
  return lisbonWeekBounds(earliest);
}

/**
 * Evaluate freshness of the `agenda` dataset from `sync_state`.
 * - `isStale`: file unchanged (`last_changed_at`) for more than 7 days.
 * - `isSyncStale`: dataset last synced (`last_synced_at`) more than 3 days ago.
 */
export function getAgendaFreshness(
  row: { last_synced_at?: string | null; last_changed_at?: string | null } | null | undefined,
  now: Date = new Date()
): AgendaSyncStatus {
  if (!row) {
    return {
      lastSyncedAt: null,
      lastChangedAt: null,
      syncAgeDays: null,
      isSyncStale: false,
      unchangedDays: null,
      isStale: false,
    };
  }

  const syncedMs = row.last_synced_at ? Date.parse(row.last_synced_at) : Number.NaN;
  const changedMs = row.last_changed_at ? Date.parse(row.last_changed_at) : Number.NaN;

  const lastSyncedAt = Number.isFinite(syncedMs) ? new Date(syncedMs) : null;
  const lastChangedAt = Number.isFinite(changedMs) ? new Date(changedMs) : null;

  const syncAgeDays = lastSyncedAt
    ? Math.max(0, Math.floor((now.getTime() - lastSyncedAt.getTime()) / DAY_MS))
    : null;

  const unchangedDays = lastChangedAt
    ? Math.max(0, Math.floor((now.getTime() - lastChangedAt.getTime()) / DAY_MS))
    : null;

  return {
    lastSyncedAt,
    lastChangedAt,
    syncAgeDays,
    isSyncStale: syncAgeDays !== null && syncAgeDays > AGENDA_SYNC_STALE_AFTER_DAYS,
    unchangedDays,
    isStale: unchangedDays !== null && unchangedDays > AGENDA_STALE_AFTER_DAYS,
  };
}

/** Quote a value for PostgREST `.or(...)` filter expressions so commas and quotes are safe. */
export function quotePostgrestValue(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** Detect PostgREST / Postgres errors caused by a table or view not yet existing in the schema. */
export function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; message?: string; status?: number; details?: string };
  if (err.code === '42P01' || err.code === 'PGRST205') return true;
  if (err.status === 404) return true;
  const msg = `${err.message ?? ''} ${err.details ?? ''}`.toLowerCase();
  return (
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}
