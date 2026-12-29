import { buildCsv, type CsvColumn, fetchAllPages, triggerCsvDownload } from '@/lib/csv';
import { supabase } from '@/lib/supabase';
import { accentInsensitivePattern } from '@/lib/text';
import {
  INITIATIVE_COLUMNS,
  VOTE_COLUMNS,
  type VoteFilters,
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
}

/**
 * Paginate a public table from Supabase, build UTF-8 BOM semicolon-separated CSV,
 * and trigger a browser download. Returns the number of exported rows.
 */
export async function exportPublicTableCsv(
  config: PublicTableExportConfig,
  { signal, onProgress, pageSize = 500 }: ExportCallbacks
): Promise<number> {
  const selectClause = config.columns.map((c) => c.key).join(', ');

  const rows = await fetchAllPages<Record<string, unknown>>(
    async (from, to, abortSignal) => {
      let query = supabase
        .from(config.table)
        .select(selectClause)
        .order(config.orderBy, { ascending: config.ascending ?? true })
        .range(from, to);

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
    { pageSize, signal, onProgress }
  );

  const csvColumns: CsvColumn<Record<string, unknown>>[] = config.columns.map((col) => ({
    header: col.header,
    value: (row) => row[col.key],
  }));

  const csv = buildCsv(csvColumns, rows);
  triggerCsvDownload(config.filename, csv);
  return rows.length;
}

/**
 * Paginate the currently filtered list of votes on /votacoes and download as CSV.
 * Returns the number of exported rows.
 */
export async function exportFilteredVotesCsv(
  filters: VoteFilters,
  { signal, onProgress, pageSize = 500 }: ExportCallbacks
): Promise<number> {
  const search = filters.search?.trim();
  const join = search ? 'initiatives!inner' : 'initiatives';

  const rows = await fetchAllPages<PartyVote>(
    async (from, to, abortSignal) => {
      let query = supabase
        .from('party_votes')
        .select(`${VOTE_COLUMNS}, ${join}(${INITIATIVE_COLUMNS})`)
        .order('voted_at', { ascending: false })
        .order('initiative_id', { ascending: true })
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
    { pageSize, signal, onProgress }
  );

  const csv = buildCsv(FILTERED_VOTES_CSV_COLUMNS, rows);
  triggerCsvDownload('debaixo-dolho-votacoes-filtradas.csv', csv);
  return rows.length;
}
