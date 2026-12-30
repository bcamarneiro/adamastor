/**
 * Deputy photo sync script.
 *
 * This script:
 * 1. Fetches active deputies for the current legislature from the database
 * 2. Skips deputies that already have stored Supabase Storage URLs (unless --force)
 * 3. Requests each portrait directly from `app.parlamento.pt` by `biography_id`
 *    (never using `external_id`, never scraping `www.parlamento.pt`)
 * 4. Treats redirects to `nophoto.jpg` as "no photo", never a success
 * 5. Validates and resizes sequentially via `sharp` (<= 512px WebP, per issue #192)
 * 6. Respects the source: one request at a time, pause between requests, honest UA,
 *    no retry on HTTP 403/429, and stops after 3 consecutive refusals
 * 7. Prints truthful counts and emits a GitHub `::warning::` on refusals without
 *    failing the surrounding data sync
 *
 * Usage:
 *   bun run src/sync-photos.ts [--dry-run] [--limit=N] [--force]
 */

import { CURRENT_LEGISLATURE } from './config.js';
import { supabase } from './supabase.js';
import {
  DEFAULT_PHOTO_DELAY_MS,
  MAX_CONSECUTIVE_REFUSALS,
  type PhotoSyncDeputy,
  runPhotoSyncBatch,
  uploadPhotoToStorage,
} from './transform/photos.js';

interface SyncOptions {
  dryRun: boolean;
  limit: number | null;
  force: boolean;
}

function parseArgs(): SyncOptions {
  const args = process.argv.slice(2);
  const options: SyncOptions = {
    dryRun: false,
    limit: null,
    force: false,
  };

  for (const arg of args) {
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg.startsWith('--limit=')) {
      const limitVal = arg.split('=')[1];
      if (limitVal) {
        const parsed = Number.parseInt(limitVal, 10);
        if (Number.isInteger(parsed) && parsed > 0) {
          options.limit = parsed;
        }
      }
    }
  }

  return options;
}

async function fetchActiveDeputies(): Promise<PhotoSyncDeputy[]> {
  const { data, error } = await supabase
    .from('deputies')
    .select('id, name, short_name, external_id, biography_id, photo_url, is_active, legislature')
    .eq('is_active', true)
    .eq('legislature', CURRENT_LEGISLATURE)
    .order('name');

  if (error) {
    throw new Error(`Failed to fetch deputies: ${error.message}`);
  }

  return (data || []) as PhotoSyncDeputy[];
}

async function main() {
  const options = parseArgs();

  console.log('📸 Deputy Photo Sync');
  console.log('=============================');
  console.log(`Mode: ${options.dryRun ? 'DRY RUN' : 'LIVE'}`);
  console.log(`Force re-sync: ${options.force ? 'YES' : 'NO'}`);
  if (options.limit) console.log(`Limit: ${options.limit}`);
  console.log('');

  const deputies = await fetchActiveDeputies();

  const summary = await runPhotoSyncBatch(
    deputies,
    {
      uploadFn: uploadPhotoToStorage,
      updateDbFn: async (deputyId, photoUrl) => {
        const { error } = await supabase
          .from('deputies')
          .update({ photo_url: photoUrl })
          .eq('id', deputyId);
        return { error: error ? error.message : null };
      },
      onItem: (item, index, total) => {
        const icon =
          item.outcome === 'stored'
            ? '✅'
            : item.outcome === 'no_photo'
              ? '—'
              : item.outcome === 'refused'
                ? '🚫'
                : '❌';
        console.log(`${icon} ${item.name}: ${item.reason}`);

        if (index % 25 === 0 || index === total) {
          console.log(`\n📊 Progress: ${index}/${total}\n`);
        }
      },
    },
    {
      dryRun: options.dryRun,
      force: options.force,
      limit: options.limit,
      delayMs: DEFAULT_PHOTO_DELAY_MS,
      maxConsecutiveRefusals: MAX_CONSECUTIVE_REFUSALS,
    }
  );

  if (summary.stopLine) {
    console.log(summary.stopLine);
  }

  console.log('\n=============================');
  console.log('📊 Final Summary');
  console.log('=============================');
  console.log(`Active deputies: ${summary.totalDeputies}`);
  console.log(`Already stored (skipped): ${summary.alreadyStored}`);
  console.log(`Candidates: ${summary.totalCandidates}`);
  console.log(`Processed: ${summary.processed}`);
  console.log(`Stored: ${summary.stored}`);
  console.log(`No photo at source: ${summary.noPhotoAtSource}`);
  console.log(`Refused: ${summary.refused}`);
  console.log(`Errors: ${summary.errors}`);

  if (summary.warningAnnotation) {
    console.log(summary.warningAnnotation);
  }

  if (options.dryRun) {
    console.log('\n⚠️  This was a dry run. No changes were made.');
    console.log('Run without --dry-run to actually sync photos.');
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
