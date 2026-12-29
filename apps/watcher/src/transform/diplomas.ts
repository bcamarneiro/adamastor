import {
  type DbDiplomaInitiativeInput,
  type DbDiplomaRecord,
  normalizeDiplomaRecords,
  type ParliamentDiploma,
} from './diplomas-helpers.js';

export interface DiplomasTransformResult {
  totalRaw: number;
  totalCanonical: number;
  supersededCount: number;
  upsertedDiplomas: number;
  upsertedLinks: number;
  deletedLinks: number;
  failedBatches: number;
}

/** Minimal Supabase-compatible client shape so unit tests can run without a live database. */
export interface DiplomasDbClient {
  // biome-ignore lint/suspicious/noExplicitAny: Supabase client builder chain varies per table
  from(table: string): any;
}

const BATCH_SIZE = 100;

export async function transformDiplomas(
  rawDiplomas: ParliamentDiploma[],
  db?: DiplomasDbClient
): Promise<DiplomasTransformResult> {
  const client: DiplomasDbClient = db ?? (await import('../supabase.js')).supabase;
  console.log(`📜 Transforming ${rawDiplomas.length} diplomas...`);

  const { diplomas, initiativeLinks } = normalizeDiplomaRecords(rawDiplomas);
  const diplomaIdMap = new Map<string, string>(); // external_id -> uuid
  let upsertedDiplomas = 0;
  let upsertedLinks = 0;
  let deletedLinks = 0;
  let failedBatches = 0;

  for (let i = 0; i < diplomas.length; i += BATCH_SIZE) {
    const batch: DbDiplomaRecord[] = diplomas.slice(i, i + BATCH_SIZE);
    const { data, error } = await client
      .from('diplomas')
      .upsert(batch, { onConflict: 'external_id' })
      .select('id, external_id');

    if (error) {
      console.error(`  ❌ Error upserting diplomas batch ${i}:`, error.message);
      failedBatches++;
      continue;
    }

    for (const row of data || []) {
      diplomaIdMap.set(String(row.external_id), String(row.id));
    }
    upsertedDiplomas += (data || []).length;
  }

  // Upsert diploma -> initiative links by Parliament external_id (IniId).
  // Initiatives do not need to exist in our `initiatives` table for the link to be stored.
  const linkRows = initiativeLinks
    .map((link: DbDiplomaInitiativeInput) => {
      const diplomaId = diplomaIdMap.get(link.diploma_external_id);
      if (!diplomaId) return null;
      return {
        diploma_id: diplomaId,
        initiative_external_id: link.initiative_external_id,
        initiative_number: link.initiative_number,
        initiative_type: link.initiative_type,
        initiative_text_url: link.initiative_text_url,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  for (let i = 0; i < linkRows.length; i += BATCH_SIZE) {
    const batch = linkRows.slice(i, i + BATCH_SIZE);
    const { error } = await client
      .from('diploma_initiatives')
      .upsert(batch, { onConflict: 'diploma_id,initiative_external_id' });

    if (error) {
      console.error(`  ❌ Error upserting diploma_initiatives batch ${i}:`, error.message);
      failedBatches++;
      continue;
    }

    upsertedLinks += batch.length;
  }

  // Reconcile removed initiative links only for a valid non-empty source file
  // after all upserts succeeded.
  if (diplomas.length > 0 && failedBatches === 0) {
    const expectedByDiploma = new Map<string, Set<string>>();
    for (const id of diplomaIdMap.values()) {
      expectedByDiploma.set(id, new Set());
    }
    for (const row of linkRows) {
      expectedByDiploma.get(row.diploma_id)?.add(row.initiative_external_id);
    }

    const diplomaIds = [...diplomaIdMap.values()];
    for (let i = 0; i < diplomaIds.length; i += BATCH_SIZE) {
      const batchIds = diplomaIds.slice(i, i + BATCH_SIZE);
      const { data: existingRows, error: selectError } = await client
        .from('diploma_initiatives')
        .select('diploma_id, initiative_external_id')
        .in('diploma_id', batchIds);

      if (selectError) {
        console.error(
          `  ❌ Error reading existing diploma_initiatives batch ${i}:`,
          selectError.message
        );
        failedBatches++;
        continue;
      }

      const staleByDiploma = new Map<string, string[]>();
      for (const row of existingRows || []) {
        const dipId = String(row.diploma_id);
        const iniExt = String(row.initiative_external_id);
        if (!expectedByDiploma.get(dipId)?.has(iniExt)) {
          const list = staleByDiploma.get(dipId) ?? [];
          list.push(iniExt);
          staleByDiploma.set(dipId, list);
        }
      }

      for (const [dipId, staleIniIds] of staleByDiploma.entries()) {
        const { error: deleteError } = await client
          .from('diploma_initiatives')
          .delete()
          .eq('diploma_id', dipId)
          .in('initiative_external_id', staleIniIds);

        if (deleteError) {
          console.error(
            `  ❌ Error deleting stale diploma_initiatives for ${dipId}:`,
            deleteError.message
          );
          failedBatches++;
          continue;
        }

        deletedLinks += staleIniIds.length;
      }
    }
  }

  const totalCanonical = diplomas.filter((d) => d.superseded_by_external_id === null).length;
  const supersededCount = diplomas.length - totalCanonical;

  console.log(
    `✅ Diplomas: ${upsertedDiplomas} upserted (${totalCanonical} canonical, ${supersededCount} superseded), ${upsertedLinks} initiative links (${deletedLinks} stale removed)\n`
  );

  return {
    totalRaw: diplomas.length,
    totalCanonical,
    supersededCount,
    upsertedDiplomas,
    upsertedLinks,
    deletedLinks,
    failedBatches,
  };
}
