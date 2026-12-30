import { measure } from './measure';

/** UTF-8 Byte Order Mark so Excel and LibreOffice open accents without extra steps. */
export const UTF8_BOM = '\uFEFF';

/** Semicolon separator matches European Portuguese spreadsheet defaults. */
export const CSV_SEPARATOR = ';';

/** Safety ceiling for browser-built CSV exports so huge tables never exhaust memory. */
export const MAX_EXPORT_ROWS = 200_000;

/** Characters that spreadsheets interpret as formulas or control prefixes at the start of a text cell. */
const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => unknown;
}

/**
 * Format a single value for CSV output:
 * - null / undefined become empty cells
 * - numbers stay unprefixed numeric strings (e.g. -42 stays -42)
 * - Date becomes ISO-8601 string
 * - arrays are joined with ", "
 * - string (or array-derived) cells starting with = + - @ tab or CR are prefixed with a single quote
 *   to prevent spreadsheet formula injection
 * - values containing separator, quotes, or newlines are wrapped in double quotes
 */
export function formatCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';

  let text: string;
  const isNumeric = typeof value === 'number';

  if (isNumeric) {
    text = Number.isFinite(value) ? String(value) : '';
  } else if (value instanceof Date) {
    text = Number.isNaN(value.getTime()) ? '' : value.toISOString();
  } else if (Array.isArray(value)) {
    text = value
      .map((item) => (item === null || item === undefined ? '' : String(item)))
      .join(', ');
  } else {
    text = String(value);
  }

  if (!isNumeric && FORMULA_TRIGGER_RE.test(text)) {
    text = `'${text}`;
  }

  if (
    text.includes(CSV_SEPARATOR) ||
    text.includes('"') ||
    text.includes('\n') ||
    text.includes('\r')
  ) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/** Build a UTF-8 BOM, semicolon-separated CSV string with CRLF line endings. */
export function buildCsv<T>(columns: readonly CsvColumn<T>[], rows: readonly T[]): string {
  const headerLine = columns.map((col) => formatCsvCell(col.header)).join(CSV_SEPARATOR);
  const bodyLines = rows.map((row) =>
    columns.map((col) => formatCsvCell(col.value(row))).join(CSV_SEPARATOR)
  );
  return `${UTF8_BOM}${[headerLine, ...bodyLines].join('\r\n')}`;
}

/** Trigger a browser file download for a generated CSV string. */
export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  measure('descarregou', { kind: 'csv' });
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export interface PaginatedFetchOptions {
  pageSize?: number;
  maxRows?: number;
  signal?: AbortSignal;
  onProgress?: (loadedCount: number) => void;
}

export interface PaginatedFetchResult<T> {
  rows: T[];
  /** True when the export hit `maxRows` while more rows remained in the source. */
  truncated: boolean;
}

/**
 * Fetch all rows of a query in fixed-size pages until a short page arrives or `maxRows` is reached.
 * Respects `AbortSignal` between pages so long downloads can be cancelled cleanly.
 */
export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number, signal?: AbortSignal) => Promise<T[]>,
  options: PaginatedFetchOptions = {}
): Promise<PaginatedFetchResult<T>> {
  const { pageSize = 500, maxRows = MAX_EXPORT_ROWS, signal, onProgress } = options;
  const rows: T[] = [];
  let truncated = false;

  for (let from = 0; ; from += pageSize) {
    if (signal?.aborted) {
      throw new DOMException('Descarregamento cancelado.', 'AbortError');
    }

    const page = await fetchPage(from, from + pageSize - 1, signal);

    if (signal?.aborted) {
      throw new DOMException('Descarregamento cancelado.', 'AbortError');
    }

    if (rows.length + page.length > maxRows) {
      rows.push(...page.slice(0, maxRows - rows.length));
      truncated = true;
      onProgress?.(rows.length);
      break;
    }

    rows.push(...page);
    onProgress?.(rows.length);

    if (page.length < pageSize) {
      break;
    }

    if (rows.length >= maxRows) {
      // Probe one row past the cap to know whether additional rows actually exist.
      const probe = await fetchPage(from + pageSize, from + pageSize, signal);
      if (signal?.aborted) {
        throw new DOMException('Descarregamento cancelado.', 'AbortError');
      }
      truncated = probe.length > 0;
      break;
    }
  }

  return { rows, truncated };
}
