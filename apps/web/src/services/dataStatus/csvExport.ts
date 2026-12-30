import {
  buildCsv,
  type CsvColumn,
  fetchAllPages,
  MAX_EXPORT_ROWS,
  triggerCsvDownload,
} from '@/lib/csv';
import { supabase } from '@/lib/supabase';
import { accentInsensitivePattern } from '@/lib/text';
import {
  fetchVotesOfTheme,
  INITIATIVE_COLUMNS,
  VOTE_COLUMNS,
  type VoteFilters,
  votesThemeOf,
} from '@/services/votes/useRecentVotes';
import { type PartyVote, partyFilterExpr } from '@/services/votes/votes';
import { FILTERED_VOTES_CSV_COLUMNS, type PublicTableExportConfig } from './exportTables';

export {
  FILTERED_VOTES_CSV_COLUMNS,
  PUBLIC_DOWNLOAD_TABLES,
  type PublicTableExportConfig,
} from './exportTables';

export interface ExportCallbacks {
  signal: AbortSignal;
  onProgress?: (loadedCount: number) => void;
  pageSize?: number;
  maxRows?: number;
}

export interface ExportResult {
  count: number;
  truncated: boolean;
}

/**
 * Paginate a public table from Supabase, build UTF-8 BOM semicolon-separated CSV,
 * and trigger a browser download. Stops at `maxRows` (default 200 000).
 */
export async function exportPublicTableCsv(
  config: PublicTableExportConfig,
  { signal, onProgress, pageSize = 500, maxRows = MAX_EXPORT_ROWS }: ExportCallbacks
): Promise<ExportResult> {
  const selectClause = config.columns.map((c) => c.key).join(', ');

  const { rows, truncated } = await fetchAllPages<Record<string, unknown>>(
    async (from, to, abortSignal) => {
      let query = supabase
        .from(config.table)
        .select(selectClause)
        .order(config.orderBy, { ascending: config.ascending ?? true });

      if (config.orderBy !== config.uniqueKey) {
        query = query.order(config.uniqueKey, { ascending: true });
      }

      query = query.range(from, to);

      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }

      const { data, error } = await query;
      if (error) {
        if (abortSignal?.aborted) {
          throw new DOMException('Descarregamento cancelado.', 'AbortError');
        }
        throw new Error(`Erro ao ler ${config.table}: ${error.message}`);
      }

      return (data ?? []) as unknown as Record<string, unknown>[];
    },
    { pageSize, maxRows, signal, onProgress }
  );

  const csvColumns: CsvColumn<Record<string, unknown>>[] = config.columns.map((col) => ({
    header: col.header,
    value: (row) => row[col.key],
  }));

  const csv = buildCsv(csvColumns, rows);
  triggerCsvDownload(config.filename, csv);
  return { count: rows.length, truncated };
}

/**
 * Paginate the currently filtered list of votes on /votacoes and download as CSV.
 * Always ends ordering with the unique `external_id` column and stops at `maxRows`.
 */
export async function exportFilteredVotesCsv(
  filters: VoteFilters,
  { signal, onProgress, pageSize = 500, maxRows = MAX_EXPORT_ROWS }: ExportCallbacks
): Promise<ExportResult> {
  const search = filters.search?.trim();
  const join = search ? 'initiatives!inner' : 'initiatives';
  const theme = votesThemeOf(filters);

  const { rows, truncated } = await fetchAllPages<PartyVote>(
    async (from, to, abortSignal) => {
      if (theme) {
        try {
          return await fetchVotesOfTheme(theme, filters, from, to, abortSignal);
        } catch (error) {
          if (abortSignal?.aborted) {
            throw new DOMException('Descarregamento cancelado.', 'AbortError');
          }
          const reason = (error as { message?: unknown } | null)?.message;
          throw new Error(`Erro ao descarregar votações: ${String(reason ?? error)}`);
        }
      }
      let query = supabase
        .from('party_votes')
        .select(`${VOTE_COLUMNS}, ${join}(${INITIATIVE_COLUMNS})`)
        .order('voted_at', { ascending: false })
        .order('initiative_id', { ascending: true })
        .order('external_id', { ascending: true })
        .range(from, to);

      if (filters.party) query = query.or(partyFilterExpr(filters.party));
      if (filters.result) query = query.eq('result', filters.result);
      if (filters.since) query = query.gt('created_at', filters.since);
      if (search)
        query = query.filter('initiatives.title', 'imatch', accentInsensitivePattern(search));
      if (abortSignal) query = query.abortSignal(abortSignal);

      const { data, error } = await query;
      if (error) {
        if (abortSignal?.aborted) {
          throw new DOMException('Descarregamento cancelado.', 'AbortError');
        }
        throw new Error(`Erro ao descarregar votações: ${error.message}`);
      }

      return (data ?? []) as unknown as PartyVote[];
    },
    { pageSize, maxRows, signal, onProgress }
  );

  const csv = buildCsv(FILTERED_VOTES_CSV_COLUMNS, rows);
  triggerCsvDownload('debaixo-dolho-votacoes-filtradas.csv', csv);
  return { count: rows.length, truncated };
}
