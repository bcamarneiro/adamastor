/**
 * Pure ISO 8601 week helpers anchored in Europe/Lisbon calendar dates.
 *
 * Kept dependency-free so both the browser app and the Node functions in `api/`
 * can parse, validate, step and format `?semana=YYYY-Www` identically.
 */

export const LISBON_TIMEZONE = 'Europe/Lisbon';

const ISO_WEEK_RE = /^(\d{4})-W(\d{2})$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const LONG_MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

export interface IsoWeekParts {
  year: number;
  week: number;
}

export interface IsoWeekBounds {
  monday: string;
  sunday: string;
}

/** Add `days` calendar days to a `YYYY-MM-DD` string using UTC calendar arithmetic (DST-safe). */
export function addCalendarDays(isoDate: string, days: number): string {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  return `${String(dt.getUTCFullYear()).padStart(4, '0')}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

/** Calendar date (`YYYY-MM-DD`) in Europe/Lisbon for an instant. */
export function lisbonCalendarDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LISBON_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** ISO week-year and week number for a `YYYY-MM-DD` calendar date. */
export function isoWeekPartsOfDate(isoDate: string): IsoWeekParts | null {
  const match = ISO_DATE_RE.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  // Move to the Thursday of the same Monday–Sunday ISO week.
  const isoDay = date.getUTCDay() || 7; // 1 = Monday ... 7 = Sunday
  date.setUTCDate(date.getUTCDate() + 4 - isoDay);

  const isoYear = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return { year: isoYear, week };
}

/** Format `{ year, week }` as `YYYY-Www`. */
export function formatIsoWeekId(parts: IsoWeekParts): string {
  return `${String(parts.year).padStart(4, '0')}-W${String(parts.week).padStart(2, '0')}`;
}

/** Number of ISO weeks in `year` (52 or 53). Dec 28 is always in the final ISO week. */
export function isoWeeksInYear(year: number): 52 | 53 {
  const last = isoWeekPartsOfDate(`${String(year).padStart(4, '0')}-12-28`);
  return last?.week === 53 ? 53 : 52;
}

/** ISO week identifier (`YYYY-Www`) for a `YYYY-MM-DD` date, or null if invalid. */
export function isoWeekOfDate(isoDate: string): string | null {
  const parts = isoWeekPartsOfDate(isoDate);
  return parts ? formatIsoWeekId(parts) : null;
}

/** Current ISO week (`YYYY-Www`) in Europe/Lisbon time. */
export function isoWeekOfInstantInLisbon(now: Date = new Date()): string {
  return isoWeekOfDate(lisbonCalendarDate(now)) ?? '2026-W01';
}

/** Parse and validate `YYYY-Www`, checking against the actual 52/53 week count of that year. */
export function parseIsoWeek(raw: string | null | undefined): IsoWeekParts | null {
  if (!raw) return null;
  const match = ISO_WEEK_RE.exec(raw.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (year < 1900 || year > 9999) return null;
  if (week < 1 || week > isoWeeksInYear(year)) return null;
  return { year, week };
}

export function isValidIsoWeek(raw: string | null | undefined): raw is string {
  return parseIsoWeek(raw) !== null;
}

/** Monday–Sunday calendar dates (`YYYY-MM-DD`) of a valid ISO week `YYYY-Www`. */
export function isoWeekBounds(weekId: string): IsoWeekBounds | null {
  const parsed = parseIsoWeek(weekId);
  if (!parsed) return null;

  // Jan 4 is always in ISO week 1 of its year.
  const jan4 = new Date(Date.UTC(parsed.year, 0, 4));
  const jan4IsoDay = jan4.getUTCDay() || 7;
  const week1Monday = addCalendarDays(
    `${String(parsed.year).padStart(4, '0')}-01-04`,
    1 - jan4IsoDay
  );
  const monday = addCalendarDays(week1Monday, (parsed.week - 1) * 7);
  return { monday, sunday: addCalendarDays(monday, 6) };
}

/** Shift an ISO week by `deltaWeeks` (handles year boundaries and 53-week years). */
export function shiftIsoWeek(weekId: string, deltaWeeks: number): string | null {
  const bounds = isoWeekBounds(weekId);
  if (!bounds) return null;
  return isoWeekOfDate(addCalendarDays(bounds.monday, deltaWeeks * 7));
}

export function previousIsoWeek(weekId: string): string | null {
  return shiftIsoWeek(weekId, -1);
}

export function nextIsoWeek(weekId: string): string | null {
  return shiftIsoWeek(weekId, 1);
}

/**
 * What comes next, from today: today until the end of next week. The latest week with votes can be
 * weeks behind (recess), so its following week may be over. For a week in the future, it runs until
 * the end of the week after that one.
 */
export function comingAgendaRange(weekId: string, now: Date = new Date()): IsoWeekBounds | null {
  const current = isoWeekOfInstantInLisbon(now);
  const next = nextIsoWeek(weekId > current ? weekId : current);
  const bounds = next ? isoWeekBounds(next) : null;
  return bounds ? { ...bounds, monday: lisbonCalendarDate(now) } : null;
}

/**
 * Human-readable European Portuguese week range, e.g.:
 * - same month: "14 a 20 de dezembro de 2026"
 * - different months, same year: "30 de março a 5 de abril de 2026"
 * - across year change: "28 de dezembro de 2026 a 3 de janeiro de 2027"
 */
export function formatIsoWeekRange(weekId: string): string | null {
  const bounds = isoWeekBounds(weekId);
  if (!bounds) return null;
  return formatCalendarRange(bounds.monday, bounds.sunday);
}

export function formatCalendarRange(monday: string, sunday: string): string {
  const start = ISO_DATE_RE.exec(monday);
  const end = ISO_DATE_RE.exec(sunday);
  if (!start || !end) return `${monday} – ${sunday}`;

  const sy = Number(start[1]);
  const sm = Number(start[2]);
  const sd = Number(start[3]);
  const ey = Number(end[1]);
  const em = Number(end[2]);
  const ed = Number(end[3]);

  const startMonth = LONG_MONTHS[sm - 1];
  const endMonth = LONG_MONTHS[em - 1];
  if (!startMonth || !endMonth) return `${monday} – ${sunday}`;

  if (sy === ey && sm === em) {
    return `${sd} a ${ed} de ${endMonth} de ${ey}`;
  }
  if (sy === ey) {
    return `${sd} de ${startMonth} a ${ed} de ${endMonth} de ${ey}`;
  }
  return `${sd} de ${startMonth} de ${sy} a ${ed} de ${endMonth} de ${ey}`;
}
