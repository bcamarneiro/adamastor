import { readFile } from 'node:fs/promises';
import { type DbAgendaEvent, normalizeAgendaEvents, todayInLisbon } from './agenda-helpers.js';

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
 * - For a valid, non-empty file with zero upsert errors, deletes future rows
 *   (`event_date >= today` in Europe/Lisbon) that are no longer in the file.
 * - Always keeps past rows (`event_date < today`).
 * - Never deletes anything when the file is missing, empty, or fails upsert.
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
  const rows = normalizeAgendaEvents(rawAgenda).map((row) => ({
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
      failed: 0,
      prunedFuture: false,
      errors: [],
      byType,
      withInitiatives,
    };
  }

  const db: AgendaDbClient =
    options.client ?? ((await import('../supabase.js')).supabase as unknown as AgendaDbClient);

  console.log(
    `📅 Transforming ${rows.length} agenda events (${byType.plenary} plenary, ${byType.committee} committee, ${byType.other} other)...`
  );

  const batchSize = 100;
  let processed = 0;
  let failed = 0;
  const errors: string[] = [];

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
  if (failed === 0 && rows.length > 0) {
    const todayIso = todayInLisbon(now);
    const currentIds = rows.map((row) => row.external_id);
    const { error: deleteError } = await db
      .from('agenda_events')
      .delete()
      .gte('event_date', todayIso)
      .not('external_id', 'in', `(${currentIds.join(',')})`);

    if (deleteError) {
      const msg = `Agenda prune of removed future events failed: ${deleteError.message}`;
      console.error(`  ❌ ${msg}`);
      errors.push(msg);
      failed += 1;
    } else {
      prunedFuture = true;
    }
  }

  console.log(
    `✅ Agenda: ${processed} upserted, ${failed} failed (${withInitiatives} with initiative links)\n`
  );

  return { processed, failed, prunedFuture, errors, byType, withInitiatives };
}
