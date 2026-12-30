/**
 * Testable deputy transformation core (no direct Supabase client import).
 */

import { pipelineResult } from '../../utils/pipeline-result.js';
import { ProgressBar } from '../../utils/progress.js';
import {
  deduplicateDeputies,
  getCurrentParty,
  getMandateDates,
  isActiveDeputy,
  parseBiographyId,
  parseLegislature,
  resolveDeputyPhotoUrl,
} from './helpers.js';
import type { DeputyMaps, ParliamentDeputado } from './types.js';

export const EXISTING_DEPUTIES_BATCH_SIZE = 200;

export interface ExistingDeputyRow {
  external_id: string;
  photo_url: string | null;
  biography_id: number | null;
}

export interface DeputiesDbClient {
  from(table: 'deputies'): {
    select(columns: string): {
      in(
        column: string,
        values: string[]
      ): PromiseLike<{
        data: ExistingDeputyRow[] | null;
        error: { message: string } | null;
      }>;
    };
    upsert(
      record: Record<string, unknown>,
      options: { onConflict: string }
    ): {
      select(columns: string): {
        single(): PromiseLike<{
          data: { id: string; external_id: string } | null;
          error: { message: string } | null;
        }>;
      };
    };
  };
}

export interface TransformDeputiesOptions {
  batchSize?: number;
  recordPipelineStep?: boolean;
  showProgress?: boolean;
}

/**
 * Fetch existing deputy photo URLs and biography IDs in bounded batches so large
 * legislatures (1,400+ rows) never exceed PostgREST URL length limits or silently
 * drop stored Supabase photo URLs on error.
 */
async function fetchExistingDeputies(
  db: DeputiesDbClient,
  externalIds: string[],
  batchSize: number
): Promise<Map<string, { photoUrl: string | null; biographyId: number | null }>> {
  const existing = new Map<string, { photoUrl: string | null; biographyId: number | null }>();

  for (let i = 0; i < externalIds.length; i += batchSize) {
    const batch = externalIds.slice(i, i + batchSize);
    const { data, error } = await db
      .from('deputies')
      .select('external_id, photo_url, biography_id')
      .in('external_id', batch);

    if (error) {
      throw new Error(`Failed to fetch existing deputies before upsert: ${error.message}`);
    }

    for (const row of data || []) {
      existing.set(row.external_id, {
        photoUrl: row.photo_url ?? null,
        biographyId: parseBiographyId(row.biography_id),
      });
    }
  }

  return existing;
}

export async function transformDeputiesWithDb(
  db: DeputiesDbClient,
  deputados: ParliamentDeputado[],
  partyMap: Map<string, string>,
  districtMap: Map<number, string>,
  options: TransformDeputiesOptions = {}
): Promise<DeputyMaps> {
  const batchSize = options.batchSize ?? EXISTING_DEPUTIES_BATCH_SIZE;
  const recordStep = options.recordPipelineStep ?? true;
  const showProgress = options.showProgress ?? true;

  console.log(`📦 Transforming ${deputados.length} deputies...`);

  const byDepId = new Map<number, string>();
  const byCadastroId = new Map<number, string>();
  let activeCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  // Deduplicate deputies by DepId (take most recent)
  const uniqueDeputies = deduplicateDeputies(deputados);

  console.log(`  Found ${uniqueDeputies.size} unique deputies`);

  // Fetch existing deputies in batches to preserve Supabase Storage photo URLs
  // and any previously known biography_id.
  const externalIds = Array.from(uniqueDeputies.values()).map((d) => String(d.DepId));
  const existingByExternalId = await fetchExistingDeputies(db, externalIds, batchSize);

  const progress = showProgress ? new ProgressBar(uniqueDeputies.size, 'Deputies') : null;

  for (const dep of uniqueDeputies.values()) {
    const partyAcronym = getCurrentParty(dep);
    const partyId = partyAcronym ? partyMap.get(partyAcronym) : null;
    const districtId = districtMap.get(dep.DepCPId);
    const isActive = isActiveDeputy(dep);
    const { start, end } = getMandateDates(dep);

    if (isActive) activeCount++;

    const externalId = String(dep.DepId);
    const existing = existingByExternalId.get(externalId);

    // Parliament open data provides `DepCadId`, which is the deputy's permanent
    // biography/cadastro ID (`BID`). Never guess by name; fall back only to an
    // existing stored biography_id if the incoming record omits it.
    const biographyId = parseBiographyId(dep.DepCadId) ?? existing?.biographyId ?? null;

    // Preserve stored Supabase Storage photo URLs; otherwise build the fallback
    // URL from `biography_id` (never `external_id`), or null when unavailable.
    const photoUrl = resolveDeputyPhotoUrl(existing?.photoUrl, biographyId);

    const deputy = {
      external_id: externalId,
      name: dep.DepNomeCompleto,
      short_name: dep.DepNomeParlamentar,
      biography_id: biographyId,
      photo_url: photoUrl,
      party_id: partyId || undefined,
      district_id: districtId || undefined,
      is_active: isActive,
      mandate_start: start || undefined,
      mandate_end: end || undefined,
      legislature: parseLegislature(dep.LegDes),
    };

    const { data, error } = await db
      .from('deputies')
      .upsert(deputy, { onConflict: 'external_id' })
      .select('id, external_id')
      .single();

    if (error || !data) {
      const message = error?.message ?? 'No deputy row returned';
      failedCount++;
      if (errors.length < 5) errors.push(`${dep.DepNomeParlamentar}: ${message}`);

      // Fail fast on authentication errors
      if (message.includes('Invalid API key') || message.includes('JWT')) {
        progress?.fail('Authentication failed');
        if (recordStep) {
          pipelineResult.addStep('Deputies', {
            status: 'error',
            processed: uniqueDeputies.size,
            failed: uniqueDeputies.size,
            errors: ['Authentication failed: Invalid Supabase API key'],
          });
        }
        throw new Error('Authentication failed: Invalid Supabase API key');
      }
      progress?.update();
      continue;
    }

    byDepId.set(dep.DepId, data.id);
    if (biographyId !== null) {
      byCadastroId.set(biographyId, data.id);
    }
    progress?.update();
  }

  progress?.complete(`${byDepId.size} loaded (${activeCount} active)`);

  // Record step result
  if (recordStep) {
    const status =
      failedCount === 0 ? 'success' : failedCount === uniqueDeputies.size ? 'error' : 'warning';
    pipelineResult.addStep('Deputies', {
      status,
      processed: uniqueDeputies.size,
      failed: failedCount,
      errors,
    });
  }

  return { byDepId, byCadastroId };
}
