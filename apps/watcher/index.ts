import { existsSync } from 'node:fs';
import { formatISO } from 'date-fns';
import schemaAgenda from './schemas/agenda.schema.json';
import schemaAtv from './schemas/atividades.schema.json';
import schemaBase from './schemas/informacao_base.schema.json';
import schemaIniciativas from './schemas/iniciativas.schema.json';
import schemaRegistoBiografico from './schemas/registo_biografico.schema.json';
import { DATASETS, SNAPSHOT_PATH } from './src/config.js';
import { fetchDatasets } from './src/fetcher.js';
import { sha256 } from './src/hash.js';
import { isBlobEnabled, makeLatest } from './src/normalise.js';
import { isB2Enabled, uploadFile } from './src/upload-b2.js';
import { validate } from './src/validator.js';

let errorCount = 0;

(async () => {
  try {
    console.log('[DEBUG] Script started');
    const ts = formatISO(new Date(), { representation: 'complete' }).replace(/[:]/g, '-');
    console.log(`[DEBUG] Timestamp generated: ${ts}`);
    await fetchDatasets(ts);
    console.log(`[DEBUG] Datasets fetched for timestamp: ${ts}`);

    // validate & hash
    for (const d of DATASETS) {
      const p = `${SNAPSHOT_PATH}/${ts}/${d.name}.json`;
      if (d.optional && !existsSync(p)) {
        console.warn(`[WARN] Optional dataset ${d.name} missing, skipping validate`);
        continue;
      }
      try {
        // biome-ignore lint/suspicious/noExplicitAny: Schema types from JSON don't match Ajv's strict typing
        const schema: any =
          d.name === 'informacao_base'
            ? schemaBase
            : d.name === 'agenda'
              ? schemaAgenda
              : d.name === 'atividades'
                ? schemaAtv
                : d.name === 'registo_biografico'
                  ? schemaRegistoBiografico
                  : schemaIniciativas;
        console.log(`[DEBUG] Validating ${d.name} with schema`);
        await validate(p, schema);

        console.log(`[DEBUG] Calculating sha256 for ${d.name}`);
        const checksum = await sha256(p);
        console.log(`${d.name} • sha256 ${checksum}`);
      } catch (err) {
        console.error(`[ERROR] Failed to process ${d.name}:`, err);
        if (!d.optional) {
          errorCount++;
        }
      }
    }

    // compare with previous snapshot
    // (left as exercise – list snapshot folder, pick newest-1, run diffFiles)

    // upload raw files to B2 (optional - for audit trail)
    if (isB2Enabled()) {
      console.log('[DEBUG] B2 archiving enabled, uploading snapshots...');
      for (const d of DATASETS) {
        const local = `${SNAPSHOT_PATH}/${ts}/${d.name}.json`;
        if (d.optional && !existsSync(local)) continue;
        try {
          const remote = `${ts}/${d.name}.json`;
          console.log(`[DEBUG] Uploading ${local} to ${remote}`);
          await uploadFile(local, remote);
        } catch (err) {
          console.error(`[ERROR] Failed to upload ${d.name}:`, err);
          if (!d.optional) {
            errorCount++;
          }
        }
      }
    } else {
      console.log('[INFO] B2 not configured, skipping snapshot archiving');
    }

    // make "latest" (optional - requires BLOB_READ_WRITE_TOKEN)
    if (isBlobEnabled()) {
      console.log('[DEBUG] Blob storage enabled, updating latest...');
      for (const d of DATASETS) {
        const local = `${SNAPSHOT_PATH}/${ts}/${d.name}.json`;
        if (d.optional && !existsSync(local)) continue;
        try {
          console.log(`[DEBUG] Making latest for ${d.name}`);
          await makeLatest(local, d.name);
        } catch (err) {
          console.error(`[ERROR] Failed to make latest for ${d.name}:`, err);
          if (!d.optional) {
            errorCount++;
          }
        }
      }
    } else {
      console.log('[INFO] Blob storage not configured, skipping latest update');
    }

    if (errorCount > 0) {
      console.error(`[ERROR] Script completed with ${errorCount} error(s)`);
      process.exit(1);
    }

    console.log('[DEBUG] Script completed successfully');
    process.exit(0);
  } catch (err) {
    console.error('[ERROR] Script failed:', err);
    process.exit(1);
  }
})();
