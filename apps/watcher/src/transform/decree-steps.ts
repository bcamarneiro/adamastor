import {
  type DbDecreeProcess,
  type DecreeSourceInitiative,
  deriveDecreeProcesses,
} from './decree-steps-helpers.js';
import type { ParliamentDiploma } from './diplomas-helpers.js';

export interface DecreeStepsTransformResult {
  totalDecrees: number;
  upserted: number;
  deleted: number;
  unassignedEvents: number;
  failedBatches: number;
}

/** Minimal Supabase-compatible client shape so unit tests can run without a live database. */
export interface DecreeStepsDbClient {
  // biome-ignore lint/suspicious/noExplicitAny: Supabase client builder chain varies per table
  from(table: string): any;
}

const BATCH_SIZE = 100;

/**
 * Stores what happened to each decree after its approval, derived from the
 * initiatives dataset. Upserts by `decree_key`, then removes rows of the same
 * legislature that the current file no longer produces (for example a decree
 * first stored without a text id and later identified).
 */
export async function transformDecreeSteps(
  initiatives: DecreeSourceInitiative[],
  diplomas: ParliamentDiploma[],
  defaultLegislature?: number,
  db?: DecreeStepsDbClient
): Promise<DecreeStepsTransformResult> {
  const client: DecreeStepsDbClient = db ?? (await import('../supabase.js')).supabase;
  const { decrees, unassigned } = deriveDecreeProcesses(initiatives, diplomas, defaultLegislature);
  console.log(`🖋️  Transforming post-approval steps of ${decrees.length} decrees...`);

  for (const event of unassigned) {
    console.warn(
      `  ⚠️  Step not assigned to a decree: initiative ${event.initiative_external_id}, ${event.phase} (${event.date ?? 'no date'}): ${event.reason}`
    );
  }

  let upserted = 0;
  let deleted = 0;
  let failedBatches = 0;
  const updatedAt = new Date().toISOString();

  for (let i = 0; i < decrees.length; i += BATCH_SIZE) {
    const batch = decrees
      .slice(i, i + BATCH_SIZE)
      .map((row: DbDecreeProcess) => ({ ...row, updated_at: updatedAt }));
    const { error } = await client
      .from('decree_processes')
      .upsert(batch, { onConflict: 'decree_key' });

    if (error) {
      console.error(`  ❌ Error upserting decree_processes batch ${i}:`, error.message);
      failedBatches++;
      continue;
    }
    upserted += batch.length;
  }

  // Remove rows the file no longer produces, only after a clean non-empty run.
  if (decrees.length > 0 && failedBatches === 0) {
    const currentKeys = new Set(decrees.map((row) => row.decree_key));
    const legislatures = [...new Set(decrees.map((row) => row.legislature))];

    for (const legislature of legislatures) {
      const { data: existing, error: selectError } = await client
        .from('decree_processes')
        .select('decree_key')
        .eq('legislature', legislature);

      if (selectError) {
        console.error('  ❌ Error reading existing decree_processes:', selectError.message);
        failedBatches++;
        continue;
      }

      const stale = ((existing ?? []) as Array<{ decree_key: string }>)
        .map((row) => String(row.decree_key))
        .filter((key) => !currentKeys.has(key));

      for (let i = 0; i < stale.length; i += BATCH_SIZE) {
        const batch = stale.slice(i, i + BATCH_SIZE);
        const { error: deleteError } = await client
          .from('decree_processes')
          .delete()
          .in('decree_key', batch);

        if (deleteError) {
          console.error('  ❌ Error deleting stale decree_processes:', deleteError.message);
          failedBatches++;
          continue;
        }
        deleted += batch.length;
      }
    }
  }

  console.log(
    `✅ Decree steps: ${upserted} decrees upserted, ${deleted} stale removed, ${unassigned.length} steps not assigned\n`
  );

  return {
    totalDecrees: decrees.length,
    upserted,
    deleted,
    unassignedEvents: unassigned.length,
    failedBatches,
  };
}
