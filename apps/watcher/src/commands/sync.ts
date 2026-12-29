/**
 * Sync Command
 *
 * Full data pipeline: fetch + transform in one command.
 *
 * Usage: bun run src/commands/sync.ts [--force]
 *
 * Options:
 *   --force  Skip hash comparison and the truncated-list check, and run full transform
 *
 * This is the command run by the daily GitHub Action.
 * It fetches fresh data from Parliament and transforms it to the database.
 * Uses hash comparison to skip transform when data hasn't changed.
 */

import { readFile } from 'node:fs/promises';
import { DATASETS, SNAPSHOT_PATH } from '../config.js';
import { supabase } from '../supabase.js';
import { checkAllDatasetsChanged, updateAllSyncStates } from '../sync-state.js';
import { runTransformPipeline } from '../transform/index.js';
import { assertInitiativesNotTruncated } from '../transform/snapshot-guard.js';
import { pipelineResult } from '../utils/pipeline-result.js';
import { flushSentry, initSentry, reportError } from '../utils/sentry.js';
import { runFetch } from './fetch.js';

interface SyncOptions {
  force?: boolean;
}

async function checkInitiativesSnapshot(snapshotPath: string): Promise<void> {
  const fetched = JSON.parse(await readFile(`${snapshotPath}/iniciativas.json`, 'utf8')).length;
  const { count, error } = await supabase
    .from('initiatives')
    .select('id', { count: 'exact', head: true });
  if (error || count === null) {
    throw new Error(`Could not count stored initiatives: ${error?.message ?? 'no count'}`);
  }
  assertInitiativesNotTruncated(fetched, count);
}

async function runSync(options: SyncOptions = {}): Promise<number> {
  const startTime = Date.now();

  console.log('╔═══════════════════════════════════════════════════════════╗');
  console.log("║           DEBAIXO D'OLHO DATA SYNC                        ║");
  console.log('╚═══════════════════════════════════════════════════════════╝\n');

  if (options.force) {
    console.log('⚠️  Force mode enabled - will skip hash comparison\n');
  }

  // Step 1: Fetch fresh data
  const timestamp = await runFetch();
  const snapshotPath = `${SNAPSHOT_PATH}/${timestamp}`;

  console.log('\n');

  // Refuse a truncated list before anything is written
  if (!options.force) {
    await checkInitiativesSnapshot(snapshotPath);
  }

  // Step 2: Check for changes (unless force mode)
  let changeResults: Map<string, { hasChanged: boolean; hash: string; fileSize: number }> | null =
    null;

  // Hashes are always computed so sync_state (data freshness) is updated even in force mode.
  {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(
      options.force ? 'CHECKING FOR CHANGES (force: transform runs anyway)' : 'CHECKING FOR CHANGES'
    );
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    const datasetNames = DATASETS.map((d) => d.name);
    changeResults = await checkAllDatasetsChanged(snapshotPath, datasetNames);

    // Check if any core datasets changed (that require transform)
    const coreDatasets = [
      'informacao_base',
      'iniciativas',
      'atividades',
      'agenda',
      'requerimentos',
      'peticoes',
      'diplomas',
    ];
    const coreChanges = coreDatasets.filter((name) => changeResults?.get(name)?.hasChanged);

    if (coreChanges.length > 0) {
      console.log(`🔄 Core datasets changed: ${coreChanges.join(', ')}`);
      console.log('   Running full transform pipeline...\n');
    } else {
      console.log('✅ No core datasets changed\n');
    }
  }

  // Step 3: Transform to database (always run - it handles its own optimizations)
  const exitCode = await runTransformPipeline(timestamp);

  // Step 4: Update sync state with new hashes (never stamp diplomas if its step failed/warned)
  if (changeResults) {
    if (
      changeResults.has('diplomas') &&
      pipelineResult.getStepStatus('Approved Diplomas') !== 'success'
    ) {
      console.warn(
        '  ⚠️  Approved Diplomas did not succeed — skipping sync_state update for diplomas'
      );
      changeResults.delete('diplomas');
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('UPDATING SYNC STATE');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    await updateAllSyncStates(changeResults);
    console.log('  ✓ Sync state updated\n');
  }

  const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log('╔═══════════════════════════════════════════════════════════╗');
  console.log('║           SYNC COMPLETE                                   ║');
  console.log('╚═══════════════════════════════════════════════════════════╝');
  console.log(`\n⏱️  Total sync time: ${totalTime}s\n`);

  return exitCode;
}

// CLI entry point
if (import.meta.main) {
  // Initialize Sentry before running
  initSentry();

  // Parse command line arguments
  const args = process.argv.slice(2);
  const options: SyncOptions = {
    force: args.includes('--force'),
  };

  runSync(options)
    .then(async (exitCode) => {
      await flushSentry();
      process.exit(exitCode);
    })
    .catch(async (err) => {
      console.error('Sync failed:', err);
      if (err instanceof Error) {
        reportError(err, { command: 'sync' });
      }
      await flushSentry();
      process.exit(1);
    });
}
