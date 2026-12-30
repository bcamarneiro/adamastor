/**
 * Main deputy transformation logic.
 * Converts Parliament API data to database format and upserts deputies.
 */

import { supabase } from '../../supabase.js';
import { type DeputiesDbClient, transformDeputiesWithDb } from './transform-core.js';
import type { DeputyMaps, ParliamentDeputado } from './types.js';

export type { DeputiesDbClient, ExistingDeputyRow } from './transform-core.js';
export { EXISTING_DEPUTIES_BATCH_SIZE, transformDeputiesWithDb } from './transform-core.js';

export async function transformDeputies(
  deputados: ParliamentDeputado[],
  partyMap: Map<string, string>,
  districtMap: Map<number, string>
): Promise<DeputyMaps> {
  return transformDeputiesWithDb(
    supabase as unknown as DeputiesDbClient,
    deputados,
    partyMap,
    districtMap
  );
}
