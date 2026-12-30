import {
  classifyThemeItems,
  type ThemeClassification,
  type ThemeItemRow,
  type ThemeItemType,
  type ThemeSources,
} from './themes-helpers.js';

export interface ThemesTransformResult {
  upserted: number;
  deletedStale: number;
  failedBatches: number;
  coverage: ThemeClassification['coverage'];
}

/** Minimal Supabase-compatible client shape so unit tests can run without a live database. */
export interface ThemesDbClient {
  // biome-ignore lint/suspicious/noExplicitAny: Supabase client builder chain varies per table
  from(table: string): any;
}

const BATCH_SIZE = 500;

/**
 * Store the themes of every item in the snapshot.
 *
 * Idempotent: rows are upserted on (item_type, external_id, theme). What a previous run
 * stored and this run no longer produces (a title or a committee changed, or the rule did)
 * is removed afterwards, per kind, and only when every batch of this run was stored.
 */
export async function transformThemes(
  sources: ThemeSources,
  db?: ThemesDbClient,
  now: Date = new Date()
): Promise<ThemesTransformResult> {
  const client: ThemesDbClient = db ?? (await import('../supabase.js')).supabase;
  const { rows, coverage } = classifyThemeItems(sources);
  const classifiedAt = now.toISOString();

  for (const [type, c] of Object.entries(coverage)) {
    console.log(
      `  🏷️  ${type}: ${c.total} items, ${c.official} by official signal, ${c.keywordOnly} by keywords only, ${c.none} without theme, ${c.multiple} with more than one`
    );
  }

  let upserted = 0;
  let failedBatches = 0;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows
      .slice(i, i + BATCH_SIZE)
      .map((row: ThemeItemRow) => ({ ...row, classified_at: classifiedAt }));
    const { error } = await client
      .from('theme_items')
      .upsert(batch, { onConflict: 'item_type,external_id,theme' });
    if (error) {
      console.error(`  ❌ Error upserting theme_items batch ${i}:`, error.message);
      failedBatches++;
      continue;
    }
    upserted += batch.length;
  }

  let deletedStale = 0;
  if (failedBatches === 0) {
    for (const type of Object.keys(coverage) as ThemeItemType[]) {
      const { error, count } = await client
        .from('theme_items')
        .delete({ count: 'exact' })
        .eq('item_type', type)
        .lt('classified_at', classifiedAt);
      if (error) {
        console.error(`  ❌ Error removing stale theme_items (${type}):`, error.message);
        failedBatches++;
        continue;
      }
      deletedStale += count ?? 0;
    }
  } else {
    console.warn('  ⚠️  Some batches failed: stale theme rows were kept for the next run');
  }

  return { upserted, deletedStale, failedBatches, coverage };
}
