import { createHash } from 'node:crypto';
import { BASE_URL, SITE_NAME, SOURCE_NAME } from '../share/site.js';

export const MAX_ENTRIES = 50;

export interface AtomEntry {
  /** Stable, globally unique Atom IRI (RFC 4287). */
  id: string;
  /** Factual title, plain text. */
  title: string;
  /** RFC 3339 UTC timestamp (YYYY-MM-DDTHH:mm:ssZ). */
  updated: string;
  /** Optional RFC 3339 UTC publication timestamp when distinct from `updated`. */
  published?: string;
  /** Link to the corresponding page on Debaixo d'olho. */
  pageUrl: string;
  /** Link to the official Parliament or Diário da República record. */
  officialUrl: string;
  /** Plain factual summary sentence in European Portuguese. */
  summary: string;
  /** Optional entry category for mixed feeds. */
  category?: {
    term: string;
    label: string;
  };
}

export interface AtomFeed {
  /** Stable feed IRI (canonical feed URL). */
  id: string;
  /** Feed title. */
  title: string;
  /** Factual subtitle stating scope and source. */
  subtitle: string;
  /** RFC 3339 UTC timestamp of the feed's latest update. */
  updated: string;
  /** Canonical self URL of the Atom feed. */
  selfUrl: string;
  /** Corresponding HTML page on Debaixo d'olho. */
  alternateUrl: string;
  /** Entries in reverse chronological order (capped at MAX_ENTRIES). */
  entries: AtomEntry[];
}

/**
 * Strips characters forbidden in XML 1.0 (control characters other than tab, LF, CR,
 * non-characters U+FFFE/U+FFFF, and unpaired UTF-16 surrogates) before escaping.
 */
function stripInvalidXmlChars(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < value.length ? value.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += value[i] + value[i + 1];
        i += 1;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) continue;
    if (
      code === 0x09 ||
      code === 0x0a ||
      code === 0x0d ||
      (code >= 0x20 && code <= 0xd7ff) ||
      (code >= 0xe000 && code <= 0xfffd)
    ) {
      out += value[i];
    }
  }
  return out;
}

/** Escapes text or attribute values for XML 1.0. */
export function escapeXml(value: string): string {
  return stripInvalidXmlChars(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Accepts only http(s) URLs for XML href attributes; falls back to a known safe URL otherwise. */
export function safeHttpUrl(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/**
 * Normalizes a PostgreSQL DATE (`YYYY-MM-DD`) or TIMESTAMPTZ string to an RFC 3339 UTC
 * timestamp (`YYYY-MM-DDTHH:mm:ssZ`) suitable for Atom `<updated>` and HTTP `Last-Modified`.
 */
export function toAtomTimestamp(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const dateMatch = DATE_ONLY_RE.exec(trimmed);
  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T00:00:00Z`;
  }

  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** Returns the UTC day start (`YYYY-MM-DDT00:00:00Z`) for deterministic empty-feed timestamps. */
export function utcDayStart(now: Date): string {
  return `${now.toISOString().slice(0, 10)}T00:00:00Z`;
}

/** Computes the feed-level `<updated>` timestamp from its entries, sync timestamp, or UTC day. */
export function resolveFeedUpdated(
  entries: readonly AtomEntry[],
  syncTimestamp: string | null | undefined,
  now: Date
): string {
  let latest: string | null = null;
  for (const entry of entries) {
    if (!latest || entry.updated > latest) latest = entry.updated;
  }
  if (latest) return latest;
  return toAtomTimestamp(syncTimestamp) ?? utcDayStart(now);
}

function renderEntry(entry: AtomEntry): string {
  const lines = [
    '  <entry>',
    `    <id>${escapeXml(entry.id)}</id>`,
    `    <title>${escapeXml(entry.title)}</title>`,
    `    <updated>${escapeXml(entry.updated)}</updated>`,
  ];

  if (entry.published) {
    lines.push(`    <published>${escapeXml(entry.published)}</published>`);
  }

  lines.push(
    `    <link rel="alternate" type="text/html" href="${escapeXml(safeHttpUrl(entry.pageUrl, BASE_URL))}" />`
  );
  lines.push(
    `    <link rel="via" type="text/html" href="${escapeXml(safeHttpUrl(entry.officialUrl, 'https://www.parlamento.pt/'))}" title="${escapeXml(`Registo oficial (${SOURCE_NAME})`)}" />`
  );

  if (entry.category) {
    lines.push(
      `    <category term="${escapeXml(entry.category.term)}" label="${escapeXml(entry.category.label)}" />`
    );
  }

  lines.push(`    <summary type="text">${escapeXml(entry.summary)}</summary>`);
  lines.push('  </entry>');
  return lines.join('\n');
}

/** Serializes an AtomFeed to a well-formed RFC 4287 Atom 1.0 XML document. */
export function renderAtomFeed(feed: AtomFeed): string {
  const capped = feed.entries.slice(0, MAX_ENTRIES);
  const lines = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="pt-PT">',
    `  <id>${escapeXml(feed.id)}</id>`,
    `  <title>${escapeXml(feed.title)}</title>`,
    `  <subtitle>${escapeXml(feed.subtitle)}</subtitle>`,
    `  <updated>${escapeXml(feed.updated)}</updated>`,
    `  <link rel="self" type="application/atom+xml" href="${escapeXml(safeHttpUrl(feed.selfUrl, BASE_URL))}" />`,
    `  <link rel="alternate" type="text/html" href="${escapeXml(safeHttpUrl(feed.alternateUrl, BASE_URL))}" />`,
    '  <author>',
    `    <name>${escapeXml(SITE_NAME)}</name>`,
    `    <uri>${escapeXml(`${BASE_URL}/`)}</uri>`,
    '  </author>',
    `  <rights>${escapeXml(`Dados oficiais: ${SOURCE_NAME} (Dados Abertos).`)}</rights>`,
    ...capped.map(renderEntry),
    '</feed>',
    '',
  ];
  return lines.join('\n');
}

/** Strong ETag computed from the exact serialized response body. */
export function computeEtag(body: string): string {
  const digest = createHash('sha256').update(body, 'utf8').digest('base64url').slice(0, 27);
  return `"${digest}"`;
}

/** Formats an RFC 3339 timestamp as an HTTP-date for `Last-Modified`. */
export function formatHttpDate(isoTimestamp: string): string {
  const ms = Date.parse(isoTimestamp);
  return new Date(Number.isFinite(ms) ? ms : 0).toUTCString();
}

function stripWeakPrefix(tag: string): string {
  const trimmed = tag.trim();
  return trimmed.startsWith('W/') ? trimmed.slice(2).trim() : trimmed;
}

/**
 * Evaluates HTTP conditional GET/HEAD headers (`If-None-Match` and `If-Modified-Since`)
 * according to RFC 9110 Sections 13.1.2 and 13.1.3.
 */
export function isNotModified(request: Request, etag: string, lastModifiedIso: string): boolean {
  const ifNoneMatch = request.headers.get('if-none-match');
  if (ifNoneMatch !== null) {
    const normalized = stripWeakPrefix(etag);
    const candidates = ifNoneMatch.split(',').map((part) => part.trim());
    return candidates.some(
      (candidate) => candidate === '*' || stripWeakPrefix(candidate) === normalized
    );
  }

  const ifModifiedSince = request.headers.get('if-modified-since');
  if (ifModifiedSince !== null) {
    const sinceMs = Date.parse(ifModifiedSince);
    const modifiedMs = Date.parse(lastModifiedIso);
    if (Number.isFinite(sinceMs) && Number.isFinite(modifiedMs)) {
      return Math.floor(modifiedMs / 1000) <= Math.floor(sinceMs / 1000);
    }
  }

  return false;
}
