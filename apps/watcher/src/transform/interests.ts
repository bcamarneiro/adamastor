/**
 * Transform module for deputy declared positions, professional activity,
 * and parliamentary organs from Parliament's RegistoBiografico open data.
 */

import { supabase } from '../supabase.js';
import {
  type InterestsDbClient,
  type ParliamentRegistoBiograficoRecord,
  syncDeputyInterestsWithDb,
  type TransformInterestsOptions,
  type TransformInterestsResult,
} from './interests-helpers.js';

export type { TransformInterestsResult };

export async function transformDeputyInterests(
  records: ParliamentRegistoBiograficoRecord[],
  cadastroIdToDeputyId: Map<number, string>,
  options: TransformInterestsOptions = {}
): Promise<TransformInterestsResult> {
  console.log(`📋 Transforming ${records.length} biographical/interests records...`);

  const result = await syncDeputyInterestsWithDb(
    supabase as unknown as InterestsDbClient,
    records,
    cadastroIdToDeputyId,
    options
  );

  if (result.matchedDeputies === 0) {
    console.log('  ⊘ No matching deputies found in registo_biografico\n');
  } else {
    console.log(
      `✅ Registo biográfico: ${result.profilesUpserted} profiles, ${result.positionsUpserted} positions, ${result.organsUpserted} parliamentary organs (${result.unmatchedDeputies} unmatched)\n`
    );
  }

  return result;
}
