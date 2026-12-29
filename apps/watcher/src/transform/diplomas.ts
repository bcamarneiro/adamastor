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

  const totalCanonical = diplomas.filter((d) => d.superseded_by_external_id === null).length;
  const supersededCount = diplomas.length - totalCanonical;

  console.log(
    `✅ Diplomas: ${upsertedDiplomas} upserted (${totalCanonical} canonical, ${supersededCount} superseded), ${upsertedLinks} initiative links\n`
  );

  return {
    totalRaw: diplomas.length,
    totalCanonical,
    supersededCount,
    upsertedDiplomas,
    upsertedLinks,
    failedBatches,
  };
}
