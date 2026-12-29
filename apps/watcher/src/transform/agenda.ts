import { readFile } from 'node:fs/promises';
import { type DbAgendaEvent, inspectAgendaPayload, todayInLisbon } from './agenda-helpers.js';

interface CountQuery {
  gte(
    column: string,
    value: string
  ): PromiseLike<{ count: number | null; error: { message: string } | null }>;
}

interface DeleteQuery {
  gte(
    column: string,
    value: string
  ): {
    not(
      column: string,
      operator: string,
      value: string
    ): PromiseLike<{ error: { message: string } | null }>;
  };
}

export interface AgendaDbClient {
  from(table: string): {
    select(column: string, options: { count: 'exact'; head: true }): CountQuery;
    upsert(
      rows: DbAgendaEvent[],
      options: { onConflict: string }
    ): PromiseLike<{ error: { message: string } | null }>;
    delete(): DeleteQuery;
  };
}

export interface TransformAgendaOptions {
  client?: AgendaDbClient;
  now?: Date;
}

export interface TransformAgendaResult {
  processed: number;
  failed: number;
  prunedFuture: boolean;
  pruneSkipReason: string | null;
  parseFailures: number;
  errors: string[];
  byType: {
    plenary: number;
    committee: number;
    other: number;
  };
  withInitiatives: number;
}

export type AgendaSnapshotLoadResult = { status: 'missing' } | { status: 'loaded'; data: unknown };

/**
 * Load and parse `agenda.json` from a snapshot directory.
 * Returns `{ status: 'missing' }` only on ENOENT (older snapshots without agenda.json).
 * Throws on corrupt JSON, empty invalid payloads, or I/O errors so the pipeline
 * reports the failure and never deletes existing rows.
 */
export async function loadAgendaSnapshotFile(filePath: string): Promise<AgendaSnapshotLoadResult> {
  let rawText: string;
  try {
    rawText = await readFile(filePath, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
      return { status: 'missing' };
    }
    throw err;
  }

  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    throw new Error('agenda.json is empty');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in agenda.json: ${message}`);
  }

  if (parsed === null || typeof parsed !== 'object') {
    throw new Error('Invalid agenda.json payload: expected an array or object');
  }

  return { status: 'loaded', data: parsed };
}

/**
 * Transform and idempotently sync Parliament agenda events:
 * - Upserts all valid events with fresh `updated_at`.
 * - Safely prunes future rows (`event_date >= today` in Europe/Lisbon) no longer in the file,
 *   ONLY when:
 *   1. File is non-empty and all upserts succeeded;
 *   2. Newest event date in the file is >= today (not an old/stale file);
 *   3. Incoming future event count is at least 50% of currently stored future rows (not partial);
 *   4. No unidentifiable parse failure occurred, and any identifiable failed external_ids
 *      are explicitly excluded from pruning.
 * - Always keeps past rows (`event_date < today`).
 */
export async function transformAgenda(
  rawAgenda: unknown,
  optionsOrClient?: TransformAgendaOptions | AgendaDbClient
): Promise<TransformAgendaResult> {
  const options: TransformAgendaOptions =
    optionsOrClient && 'from' in optionsOrClient
      ? { client: optionsOrClient }
      : (optionsOrClient ?? {});

  const now = options.now ?? new Date();
  const nowIso = now.toISOString();
  const todayIso = todayInLisbon(now);

  const inspection = inspectAgendaPayload(rawAgenda);
  const rows = inspection.rows.map((row) => ({
    ...row,
    updated_at: nowIso,
  }));

  const byType = { plenary: 0, committee: 0, other: 0 };
  let withInitiatives = 0;

  for (const row of rows) {
    byType[row.event_type]++;
    if (row.initiative_external_ids.length > 0) withInitiatives++;
  }

  if (rows.length === 0) {
    console.log('📅 Agenda: 0 valid events — skipping upsert and keeping existing rows');
    return {
      processed: 0,
      failed: inspection.parseFailures,
      prunedFuture: false,
      pruneSkipReason: 'empty-file',
      parseFailures: inspection.parseFailures,
      errors:
        inspection.parseFailures > 0
          ? [`${inspection.parseFailures} agenda item(s) failed to parse`]
          : [],
      byType,
      withInitiatives,
    };
  }

  const db: AgendaDbClient =
    options.client ?? ((await import('../supabase.js')).supabase as unknown as AgendaDbClient);

  // Measure currently stored future rows BEFORE upserting so we can detect partial/truncated files
  const { count: storedFutureCount, error: countError } = await db
    .from('agenda_events')
    .select('external_id', { count: 'exact', head: true })
    .gte('event_date', todayIso);

  console.log(
    `📅 Transforming ${rows.length} agenda events (${byType.plenary} plenary, ${byType.committee} committee, ${byType.other} other)...`
  );

  const batchSize = 100;
  let processed = 0;
  let failed = 0;
  const errors: string[] = [];

  if (inspection.parseFailures > 0) {
    console.warn(
      `  ⚠️  ${inspection.parseFailures} agenda item(s) failed to parse and will not be pruned`
    );
  }

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await db.from('agenda_events').upsert(batch, { onConflict: 'external_id' });

    if (error) {
      const msg = `Agenda upsert batch ${i} failed: ${error.message}`;
      console.error(`  ❌ ${msg}`);
      errors.push(msg);
      failed += batch.length;
      continue;
    }

    processed += batch.length;
  }

  let prunedFuture = false;
  let pruneSkipReason: string | null = null;

  if (failed > 0) {
    pruneSkipReason = 'upsert-failed';
    console.warn('  ⚠️  Skipping agenda prune: one or more upsert batches failed');
  } else if (countError) {
    pruneSkipReason = 'count-failed';
    console.warn(
      `  ⚠️  Skipping agenda prune: could not count stored future rows (${countError.message})`
    );
  } else if (inspection.unidentifiableFailures > 0) {
    pruneSkipReason = 'unidentifiable-parse-failures';
    console.warn(
      `  ⚠️  Skipping agenda prune: ${inspection.unidentifiableFailures} agenda item(s) failed to parse without a valid Id`
    );
  } else {
    const newestEventDate = rows.reduce(
      (max, row) => (row.event_date > max ? row.event_date : max),
      rows[0]?.event_date ?? ''
    );
    const incomingFutureCount = rows.filter((row) => row.event_date >= todayIso).length;

    if (newestEventDate < todayIso) {
      pruneSkipReason = 'stale-file';
      console.warn(
        `  ⚠️  Skipping agenda prune: newest event date in file (${newestEventDate}) is before today (${todayIso})`
      );
    } else if (
      typeof storedFutureCount === 'number' &&
      storedFutureCount > 0 &&
      incomingFutureCount < storedFutureCount * 0.5
    ) {
      pruneSkipReason = 'partial-file';
      console.warn(
        `  ⚠️  Skipping agenda prune: file has ${incomingFutureCount} future event(s), fewer than 50% of ${storedFutureCount} currently stored`
      );
    } else {
      // Keep every upserted id AND every identifiable external_id that failed to parse in this run
      const protectedIds = [
        ...new Set([...rows.map((r) => r.external_id), ...inspection.failedExternalIds]),
      ];
      const { error: deleteError } = await db
        .from('agenda_events')
        .delete()
        .gte('event_date', todayIso)
        .not('external_id', 'in', `(${protectedIds.join(',')})`);

      if (deleteError) {
        const msg = `Agenda prune of removed future events failed: ${deleteError.message}`;
        console.error(`  ❌ ${msg}`);
        errors.push(msg);
        failed += 1;
      } else {
        prunedFuture = true;
      }
    }
  }

  console.log(
    `✅ Agenda: ${processed} upserted, ${failed} failed (${withInitiatives} with initiative links)\n`
  );

  return {
    processed,
    failed,
    prunedFuture,
    pruneSkipReason,
    parseFailures: inspection.parseFailures,
    errors,
    byType,
    withInitiatives,
  };
}
