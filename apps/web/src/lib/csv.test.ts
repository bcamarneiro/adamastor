import { describe, expect, it, vi } from 'vitest';
import { buildCsv, CSV_SEPARATOR, fetchAllPages, formatCsvCell, UTF8_BOM } from './csv';

describe('formatCsvCell', () => {
  it('returns empty string for null and undefined', () => {
    expect(formatCsvCell(null)).toBe('');
    expect(formatCsvCell(undefined)).toBe('');
  });

  it('formats dates as ISO strings and arrays with commas', () => {
    expect(formatCsvCell(new Date('2026-03-15T10:30:00.000Z'))).toBe('2026-03-15T10:30:00.000Z');
    expect(formatCsvCell(['PS', 'PSD', 'IL'])).toBe('PS, PSD, IL');
  });

  it('quotes cells containing semicolons, quotes, or line breaks', () => {
    expect(formatCsvCell('A;B')).toBe('"A;B"');
    expect(formatCsvCell('Disse "sim"')).toBe('"Disse ""sim"""');
    expect(formatCsvCell('linha 1\nlinha 2')).toBe('"linha 1\nlinha 2"');
  });
});

describe('buildCsv', () => {
  it('prefixes UTF-8 BOM, separates columns with semicolon, and uses CRLF', () => {
    const csv = buildCsv(
      [
        { header: 'data', value: (r: { date: string; title: string }) => r.date },
        { header: 'título', value: (r) => r.title },
      ],
      [
        { date: '2026-03-15', title: 'Apoio à habitação; Lisboa' },
        { date: '2026-03-10', title: 'Transporte público' },
      ]
    );

    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv.slice(1)).toBe(
      [
        `data${CSV_SEPARATOR}título`,
        `2026-03-15${CSV_SEPARATOR}"Apoio à habitação; Lisboa"`,
        `2026-03-10${CSV_SEPARATOR}Transporte público`,
      ].join('\r\n')
    );
  });
});

describe('fetchAllPages', () => {
  it('paginates until a short page arrives and reports progress', async () => {
    const pages = [[1, 2], [3, 4], [5]];
    const fetchPage = vi.fn(async (from: number) => pages[from / 2] ?? []);
    const progress: number[] = [];

    const rows = await fetchAllPages(fetchPage, {
      pageSize: 2,
      onProgress: (count) => progress.push(count),
    });

    expect(rows).toEqual([1, 2, 3, 4, 5]);
    expect(progress).toEqual([2, 4, 5]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('aborts cleanly when the AbortSignal is triggered', async () => {
    const controller = new AbortController();
    const fetchPage = vi.fn(async (from: number) => {
      if (from === 2) controller.abort();
      return [from, from + 1];
    });

    await expect(
      fetchAllPages(fetchPage, { pageSize: 2, signal: controller.signal })
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
