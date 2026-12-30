/**
 * Minimal, strict XML builders for sitemaps.org 0.9 (`sitemapindex` and `urlset`).
 *
 * Only real dates from the database are written into `<lastmod>`: invalid or missing
 * dates are omitted rather than invented.
 */

const XML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

export function escapeXml(value: string): string {
  return (
    value
      // biome-ignore lint/suspicious/noControlCharactersInRegex: XML 1.0 forbids control characters
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, '')
      .replace(/[&<>"']/g, (char) => XML_ENTITIES[char])
  );
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/;

/**
 * Turns a real ISO date or timestamp into a W3C `YYYY-MM-DD` date, or null when missing
 * or invalid. Checks calendar validity so malformed strings never become `<lastmod>`.
 */
export function formatLastmod(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = ISO_DAY.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** The latest valid `YYYY-MM-DD` date among the candidates, or null when none is valid. */
export function latestLastmod(values: Array<string | null | undefined>): string | null {
  let latest: string | null = null;
  for (const value of values) {
    const formatted = formatLastmod(value);
    if (formatted && (!latest || formatted > latest)) {
      latest = formatted;
    }
  }
  return latest;
}

export interface SitemapEntry {
  loc: string;
  lastmod?: string | null;
}

export function buildSitemapIndexXml(entries: SitemapEntry[]): string {
  const seen = new Set<string>();
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const entry of entries) {
    if (seen.has(entry.loc)) continue;
    seen.add(entry.loc);
    const lastmod = formatLastmod(entry.lastmod);
    lines.push('  <sitemap>');
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    if (lastmod) {
      lines.push(`    <lastmod>${lastmod}</lastmod>`);
    }
    lines.push('  </sitemap>');
  }

  lines.push('</sitemapindex>');
  return `${lines.join('\n')}\n`;
}

export function buildUrlsetXml(entries: SitemapEntry[]): string {
  const seen = new Set<string>();
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const entry of entries) {
    if (seen.has(entry.loc)) continue;
    seen.add(entry.loc);
    const lastmod = formatLastmod(entry.lastmod);
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    if (lastmod) {
      lines.push(`    <lastmod>${lastmod}</lastmod>`);
    }
    lines.push('  </url>');
  }

  lines.push('</urlset>');
  return `${lines.join('\n')}\n`;
}
