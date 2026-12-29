/** UTF-8 Byte Order Mark so Excel and LibreOffice open accents without extra steps. */
export const UTF8_BOM = '\uFEFF';

/** Semicolon separator matches European Portuguese spreadsheet defaults. */
export const CSV_SEPARATOR = ';';

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => unknown;
}

/**
 * Format a single value for CSV output:
 * - null / undefined become empty cells
 * - Date becomes ISO-8601 string
 * - arrays are joined with ", "
 * - values containing separator, quotes, or newlines are wrapped in double quotes
 */
export function formatCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';

  let text: string;
  if (value instanceof Date) {
    text = Number.isNaN(value.getTime()) ? '' : value.toISOString();
  } else if (Array.isArray(value)) {
    text = value
      .map((item) => (item === null || item === undefined ? '' : String(item)))
      .join(', ');
  } else {
    text = String(value);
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
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export interface PaginatedFetchOptions {
  pageSize?: number;
  signal?: AbortSignal;
  onProgress?: (loadedCount: number) => void;
}

/**
 * Fetch all rows of a query in fixed-size pages until a short page arrives.
 * Respects `AbortSignal` between pages so long downloads can be cancelled cleanly.
 */
export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number, signal?: AbortSignal) => Promise<T[]>,
  options: PaginatedFetchOptions = {}
): Promise<T[]> {
  const { pageSize = 500, signal, onProgress } = options;
  const rows: T[] = [];

  for (let from = 0; ; from += pageSize) {
    if (signal?.aborted) {
      throw new DOMException('Descarregamento cancelado.', 'AbortError');
    }

    const page = await fetchPage(from, from + pageSize - 1, signal);

    if (signal?.aborted) {
      throw new DOMException('Descarregamento cancelado.', 'AbortError');
    }

    rows.push(...page);
    onProgress?.(rows.length);

    if (page.length < pageSize) {
      break;
    }
  }

  return rows;
}
