import { CURRENT_LEGISLATURE } from './config.js';
import { supabase } from './supabase.js';
import {
  MAX_CONSECUTIVE_REFUSALS,
  type PhotoSyncDeputy,
  runPhotoSyncBatch,
  uploadPhotoToStorage,
} from './transform/photos.js';

async function main() {
  console.log('Retrying failed deputy photo syncs...\n');

  // Get active deputies for the current legislature that do not yet have stored photos
  const { data: deputies, error } = await supabase
    .from('deputies')
    .select('id, name, short_name, external_id, biography_id, photo_url, legislature')
    .eq('is_active', true)
    .eq('legislature', CURRENT_LEGISLATURE)
    .order('name');

  if (error) {
    console.error('Error fetching deputies:', error.message);
    process.exit(1);
  }

  const summary = await runPhotoSyncBatch(
    (deputies || []) as PhotoSyncDeputy[],
    {
      uploadFn: uploadPhotoToStorage,
      updateDbFn: async (deputyId, photoUrl) => {
        const { error: updateError } = await supabase
          .from('deputies')
          .update({ photo_url: photoUrl })
          .eq('id', deputyId);
        return { error: updateError ? updateError.message : null };
      },
      onItem: (item) => {
        console.log(
          `  ${item.name} (BID=${item.biographyId ?? 'null'}): ${item.outcome} (${item.reason})`
        );
      },
    },
    {
      force: false,
      delayMs: 2000,
      maxConsecutiveRefusals: MAX_CONSECUTIVE_REFUSALS,
    }
  );

  if (summary.totalCandidates === 0) {
    console.log('All deputies already have stored photo URLs!');
    return;
  }

  if (summary.stopLine) {
    console.log(summary.stopLine);
  }

  console.log(
    `\n✅ Done: ${summary.stored} stored, ${summary.noPhotoAtSource} no photo at source, ${summary.refused} refused, ${summary.errors} errors`
  );

  if (summary.warningAnnotation) {
    console.log(summary.warningAnnotation);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
