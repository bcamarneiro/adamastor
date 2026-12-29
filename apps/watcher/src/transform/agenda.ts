import { type DbAgendaEvent, normalizeAgendaEvents } from './agenda-helpers.js';

export interface AgendaDbClient {
  from(table: string): {
    upsert(
      rows: DbAgendaEvent[],
      options: { onConflict: string }
    ): PromiseLike<{ error: { message: string } | null }>;
  };
}

export interface TransformAgendaResult {
  processed: number;
  failed: number;
  byType: {
    plenary: number;
    committee: number;
    other: number;
  };
  withInitiatives: number;
}

/**
 * Transform and idempotently upsert Parliament agenda events.
 * Existing past events are kept untouched (upsert only, never delete).
 */
export async function transformAgenda(
  rawAgenda: unknown,
  client?: AgendaDbClient
): Promise<TransformAgendaResult> {
  const rows = normalizeAgendaEvents(rawAgenda);

  const byType = { plenary: 0, committee: 0, other: 0 };
  let withInitiatives = 0;

  for (const row of rows) {
    byType[row.event_type]++;
    if (row.initiative_external_ids.length > 0) withInitiatives++;
  }

  if (rows.length === 0) {
    console.log('📅 Agenda: 0 valid events to upsert');
    return { processed: 0, failed: 0, byType, withInitiatives };
  }

  const db: AgendaDbClient =
    client ?? ((await import('../supabase.js')).supabase as unknown as AgendaDbClient);

  console.log(
    `📅 Transforming ${rows.length} agenda events (${byType.plenary} plenary, ${byType.committee} committee, ${byType.other} other)...`
  );

  const batchSize = 100;
  let processed = 0;
  let failed = 0;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await db.from('agenda_events').upsert(batch, { onConflict: 'external_id' });

    if (error) {
      console.error(`  ❌ Error upserting agenda batch ${i}:`, error.message);
      failed += batch.length;
      continue;
    }

    processed += batch.length;
  }

  console.log(
    `✅ Agenda: ${processed} upserted, ${failed} failed (${withInitiatives} with initiative links)\n`
  );

  return { processed, failed, byType, withInitiatives };
}
