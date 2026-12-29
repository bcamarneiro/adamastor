/**
 * Pure RFC 5545 (.ics) calendar generator for parliamentary agenda events.
 * Uses Europe/Lisbon time zone (WET/WEST) and proper text escaping & line folding.
 * Never invents end times, durations, or locations not present in the source data.
 */

export interface IcsEventInput {
  external_id: number;
  event_date: string; // YYYY-MM-DD
  end_date?: string | null; // YYYY-MM-DD
  start_time?: string | null; // HH:MM:SS or HH:MM
  end_time?: string | null; // HH:MM:SS or HH:MM
  all_day?: boolean;
  title: string;
  subtitle?: string | null;
  section?: string | null;
  committee?: string | null;
  location?: string | null;
  official_url?: string | null;
  summary?: string | null;
  summary_excerpt?: string | null;
}

const DEFAULT_OFFICIAL_URL = 'https://agenda.parlamento.pt/';

/** RFC 5545 VTIMEZONE definition for Europe/Lisbon (WET UTC+00:00 / WEST UTC+01:00). */
const VTIMEZONE_EUROPE_LISBON = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Lisbon',
  'X-LIC-LOCATION:Europe/Lisbon',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0000',
  'TZOFFSETTO:+0100',
  'TZNAME:WEST',
  'DTSTART:19700329T010000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0000',
  'TZNAME:WET',
  'DTSTART:19701025T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

/**
 * Escape text values per RFC 5545 §3.3.11:
 * backslash, semicolon, comma, and newlines.
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Fold a single content line so no line exceeds 75 UTF-8 octets (RFC 5545 §3.1).
 * Never splits in the middle of a multi-byte UTF-8 character.
 */
export function foldIcsLine(line: string, maxOctets = 75): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= maxOctets) return line;

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    if (currentBytes + charBytes > maxOctets && current.length > 0) {
      chunks.push(current);
      current = ` ${char}`;
      currentBytes = 1 + charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks.join('\r\n');
}

function compactDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

function nextIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return `${String(dt.getUTCFullYear()).padStart(4, '0')}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

/** Parliament uses 23:59 as an open-ended placeholder time; treat it as no time. */
function isPlaceholderTime(parts: [number, number, number]): boolean {
  return parts[0] === 23 && parts[1] === 59;
}

function normalizeTimeParts(time: string | null | undefined): [number, number, number] | null {
  if (!time) return null;
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time.trim());
  if (!match) return null;
  const parts: [number, number, number] = [
    Number(match[1]),
    Number(match[2]),
    match[3] ? Number(match[3]) : 0,
  ];
  return isPlaceholderTime(parts) ? null : parts;
}

function formatCompactTime(h: number, m: number, s: number): string {
  return `${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}${String(s).padStart(2, '0')}`;
}

function formatUtcStamp(date: Date): string {
  return (
    String(date.getUTCFullYear()).padStart(4, '0') +
    String(date.getUTCMonth() + 1).padStart(2, '0') +
    String(date.getUTCDate()).padStart(2, '0') +
    'T' +
    String(date.getUTCHours()).padStart(2, '0') +
    String(date.getUTCMinutes()).padStart(2, '0') +
    String(date.getUTCSeconds()).padStart(2, '0') +
    'Z'
  );
}

function isMonthlyOverview(event: IcsEventInput): boolean {
  const sec = (event.section ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  return sec === 'resumo da calendarizacao';
}

function buildVEventLines(event: IcsEventInput, dtstamp: string): string[] {
  const startParts = event.all_day ? null : normalizeTimeParts(event.start_time);
  const endParts = event.all_day ? null : normalizeTimeParts(event.end_time);
  const endDate =
    event.end_date && event.end_date >= event.event_date ? event.end_date : event.event_date;

  const lines: string[] = [
    'BEGIN:VEVENT',
    `UID:agenda-${event.external_id}@debaixo-dolho.pt`,
    `DTSTAMP:${dtstamp}`,
  ];

  if (!startParts) {
    // All-day or unscheduled-time event: VALUE=DATE with exclusive next-day DTEND
    lines.push(`DTSTART;VALUE=DATE:${compactDate(event.event_date)}`);
    lines.push(`DTEND;VALUE=DATE:${compactDate(nextIsoDate(endDate))}`);
  } else {
    lines.push(
      `DTSTART;TZID=Europe/Lisbon:${compactDate(event.event_date)}T${formatCompactTime(...startParts)}`
    );

    // Emit DTEND ONLY when the source provides a genuine end time after DTSTART.
    // Per RFC 5545 §3.6.1, DTSTART alone is valid and avoids inventing durations.
    const startSeconds = startParts[0] * 3600 + startParts[1] * 60 + startParts[2];
    const hasExplicitEnd =
      endParts !== null &&
      (endDate > event.event_date ||
        endParts[0] * 3600 + endParts[1] * 60 + endParts[2] > startSeconds);

    if (hasExplicitEnd && endParts) {
      lines.push(
        `DTEND;TZID=Europe/Lisbon:${compactDate(endDate)}T${formatCompactTime(...endParts)}`
      );
    }
  }

  const summaryTitle = event.subtitle ? `${event.title} — ${event.subtitle}` : event.title;
  const url = event.official_url || DEFAULT_OFFICIAL_URL;

  const descriptionParts: string[] = [];
  if (event.committee && event.committee !== event.title) {
    descriptionParts.push(`Órgão: ${event.committee}`);
  }
  const bodySummary = event.summary ?? event.summary_excerpt ?? null;
  if (bodySummary) {
    descriptionParts.push(bodySummary);
  }
  descriptionParts.push(`Fonte oficial: ${url}`);
  descriptionParts.push("Exportado a partir do Debaixo d'olho (hora de Lisboa).");

  lines.push(`SUMMARY:${escapeIcsText(summaryTitle)}`);

  // Emit LOCATION only when the source provides one; never invent a location.
  const location = event.location?.trim();
  if (location) {
    lines.push(`LOCATION:${escapeIcsText(location)}`);
  }

  lines.push(`DESCRIPTION:${escapeIcsText(descriptionParts.join('\n\n'))}`);
  lines.push(`URL:${url}`);
  lines.push('END:VEVENT');

  return lines;
}

/** Build a complete RFC 5545 `.ics` file for one or more agenda events. */
export function buildAgendaIcs(
  events: IcsEventInput[],
  calendarName = 'Agenda da Assembleia da República',
  now: Date = new Date()
): string {
  const validEvents = events.filter((ev) => !isMonthlyOverview(ev));
  const dtstamp = formatUtcStamp(now);
  const hasTimedEvent = validEvents.some((ev) => !ev.all_day && normalizeTimeParts(ev.start_time));

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    "PRODID:-//Debaixo d'olho//Agenda Parlamentar//PT",
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    'X-WR-TIMEZONE:Europe/Lisbon',
    ...(hasTimedEvent ? VTIMEZONE_EUROPE_LISBON : []),
    ...validEvents.flatMap((event) => buildVEventLines(event, dtstamp)),
    'END:VCALENDAR',
  ];

  return `${lines.map((line) => foldIcsLine(line)).join('\r\n')}\r\n`;
}

/** Build a single-event `.ics` calendar string. */
export function buildEventIcs(event: IcsEventInput, now: Date = new Date()): string {
  return buildAgendaIcs([event], event.title, now);
}

/** Trigger a client-side download of an `.ics` file (no server round-trip, no tracking). */
export function downloadIcs(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
