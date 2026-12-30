import { DATASETS } from './config.js';

export const DEFAULT_OPTIONAL_DATASETS = new Set(
  DATASETS.filter((d) => d.optional).map((d) => d.name)
);

export type DatasetCheckFn = (
  filePath: string,
  dataset: string
) => Promise<{ hasChanged: boolean; currentHash: string; fileSize: number }>;

/**
 * Pure coordinator for checking multiple datasets while allowing optional datasets
 * to fail (e.g. ENOENT when an optional download failed) without aborting the sync.
 */
export async function checkAllDatasetsChangedWith(
  snapshotPath: string,
  datasetNames: string[],
  checkOne: DatasetCheckFn,
  optionalDatasets: ReadonlySet<string> = DEFAULT_OPTIONAL_DATASETS
): Promise<Map<string, { hasChanged: boolean; hash: string; fileSize: number }>> {
  const results = new Map<string, { hasChanged: boolean; hash: string; fileSize: number }>();

  const settled = await Promise.allSettled(
    datasetNames.map(async (name) => {
      const filePath = `${snapshotPath}/${name}.json`;
      const result = await checkOne(filePath, name);
      return { name, result };
    })
  );

  for (let i = 0; i < datasetNames.length; i++) {
    const name = datasetNames[i];
    const entry = settled[i];
    if (!name || !entry) continue;

    if (entry.status === 'fulfilled') {
      results.set(name, {
        hasChanged: entry.value.result.hasChanged,
        hash: entry.value.result.currentHash,
        fileSize: entry.value.result.fileSize,
      });
    } else if (optionalDatasets.has(name)) {
      const msg = entry.reason instanceof Error ? entry.reason.message : String(entry.reason);
      console.warn(`  ⚠️ Optional dataset ${name} skipped in change check: ${msg}`);
    } else {
      throw entry.reason;
    }
  }

  return results;
}
