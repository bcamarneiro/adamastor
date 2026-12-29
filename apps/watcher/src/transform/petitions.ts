import { supabase } from '../supabase.js';
import {
  type DbPetitionCommitteeStepInput,
  normalizePetition,
  type ParliamentPeticao,
} from './petitions-helpers.js';

export async function transformPetitions(peticoes: ParliamentPeticao[]): Promise<{
  petitionMap: Map<string, string>;
  stepsUpserted: number;
}> {
  console.log(`📜 Transforming ${peticoes.length} petitions...`);

  const petitionMap = new Map<string, string>(); // external_id -> uuid
  const allSteps: DbPetitionCommitteeStepInput[] = [];
  const batchSize = 100;

  for (let i = 0; i < peticoes.length; i += batchSize) {
    const batch = peticoes.slice(i, i + batchSize);
    const normalized = batch.map((raw) => normalizePetition(raw));
    const petitions = normalized.map((n) => n.petition);

    const { data, error } = await supabase
      .from('petitions')
      .upsert(petitions, { onConflict: 'external_id' })
      .select('id, external_id');

    if (error) {
      console.error(`  ❌ Error upserting petitions batch ${i}:`, error.message);
      continue;
    }

    for (const row of data || []) {
      petitionMap.set(String(row.external_id), row.id);
    }

    for (const item of normalized) {
      if (petitionMap.has(item.petition.external_id)) {
        allSteps.push(...item.committeeSteps);
      }
    }

    process.stdout.write(
      `  Processed ${Math.min(i + batchSize, peticoes.length)}/${peticoes.length}\r`
    );
  }

  let stepsUpserted = 0;
  for (let i = 0; i < allSteps.length; i += batchSize) {
    const batch = allSteps.slice(i, i + batchSize).flatMap((step) => {
      const petitionId = petitionMap.get(step.petition_external_id);
      if (!petitionId) return [];
      const { petition_external_id: _ext, ...rest } = step;
      return [{ petition_id: petitionId, ...rest }];
    });

    if (batch.length === 0) continue;

    const { error } = await supabase
      .from('petition_committee_steps')
      .upsert(batch, { onConflict: 'petition_id,committee_external_id,step_order' });

    if (error) {
      console.error(`  ❌ Error upserting petition committee steps batch ${i}:`, error.message);
      continue;
    }

    stepsUpserted += batch.length;
  }

  console.log(
    `\n✅ Petitions: ${petitionMap.size} loaded, ${stepsUpserted} committee steps upserted\n`
  );

  return { petitionMap, stepsUpserted };
}
