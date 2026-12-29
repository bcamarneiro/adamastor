import { createWriteStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { DATASETS, type DatasetConfig, POLITENESS_UA, SNAPSHOT_PATH } from './config.js';
import { sanitizeRegistoBiograficoSnapshot } from './transform/interests-helpers.js';

const MAX_RETRIES = 3;
const INITIAL_DELAY_MS = 1000;

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type FetchFn = typeof fetch;

export interface FetchDatasetsOptions {
  datasets?: DatasetConfig[];
  snapshotPath?: string;
  fetchImpl?: FetchFn;
  retries?: number;
  retryBaseDelayMs?: number;
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  fetchImpl: FetchFn = fetch,
  retries = MAX_RETRIES,
  baseDelayMs = INITIAL_DELAY_MS
): Promise<Response> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetchImpl(url, options);
      if (res.ok) return res;

      // Retry on 5xx errors
      if (res.status >= 500) {
        lastError = new Error(`Server error: ${res.status}`);
        console.warn(`[WARN] Attempt ${attempt}/${retries} failed: ${res.status}`);
      } else {
        // Don't retry on 4xx errors
        throw new Error(`HTTP ${res.status}`);
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.warn(`[WARN] Attempt ${attempt}/${retries} failed: ${lastError.message}`);
    }

    if (attempt < retries) {
      const delay = baseDelayMs * 2 ** (attempt - 1);
      console.log(`[DEBUG] Retrying in ${delay}ms...`);
      await sleep(delay);
    }
  }

  throw lastError || new Error('Fetch failed after retries');
}

export async function fetchSingleDataset(
  dataset: DatasetConfig,
  timestamp: string,
  options: Omit<FetchDatasetsOptions, 'datasets'> = {}
): Promise<void> {
  const baseDir = options.snapshotPath ?? SNAPSHOT_PATH;
  const fetchImpl = options.fetchImpl ?? fetch;
  const retries = options.retries ?? MAX_RETRIES;
  const retryBaseDelayMs = options.retryBaseDelayMs ?? INITIAL_DELAY_MS;

  console.log(`[DEBUG] Fetching dataset: ${dataset.name} from ${dataset.url}`);
  const res = await fetchWithRetry(
    dataset.url,
    { headers: { 'user-agent': POLITENESS_UA } },
    fetchImpl,
    retries,
    retryBaseDelayMs
  );
  if (!res.ok) throw new Error(`${dataset.name} download failed ${res.status}`);

  const filePath = `${baseDir}/${timestamp}/${dataset.name}.json`;

  // Privacy: strip registo_biografico to allowlisted public-role keys and redact sensitive
  // free-text patterns in memory BEFORE anything is written to disk, validated, or archived.
  if (dataset.name === 'registo_biografico') {
    const rawText = await res.text();
    const sanitized = sanitizeRegistoBiograficoSnapshot(rawText);
    console.log(
      `[DEBUG] Writing sanitized registo_biografico (${sanitized.length} records) to: ${filePath}`
    );
    await writeFile(filePath, JSON.stringify(sanitized), 'utf8');
    console.log(`[DEBUG] Finished writing sanitized snapshot: ${filePath}`);
    return;
  }

  console.log(`[DEBUG] Writing dataset to: ${filePath}`);
  const file = createWriteStream(filePath);
  await pipeline(res.body as unknown as NodeJS.ReadableStream, file);
  console.log(`[DEBUG] Finished writing: ${filePath}`);
}

export async function fetchDatasets(
  timestamp: string,
  options: FetchDatasetsOptions = {}
): Promise<{ succeeded: string[]; failedOptional: string[] }> {
  const datasets = options.datasets ?? DATASETS;
  const baseDir = options.snapshotPath ?? SNAPSHOT_PATH;

  try {
    console.log(`[DEBUG] Creating snapshot directory: ${baseDir}/${timestamp}`);
    await mkdir(`${baseDir}/${timestamp}`, { recursive: true });

    console.log(`[DEBUG] Fetching ${datasets.length} datasets in parallel...`);
    const startTime = Date.now();

    const settled = await Promise.allSettled(
      datasets.map((d) => fetchSingleDataset(d, timestamp, options))
    );

    const succeeded: string[] = [];
    const failedOptional: string[] = [];
    const requiredFailures: Array<{ name: string; reason: unknown }> = [];

    for (let i = 0; i < datasets.length; i++) {
      const dataset = datasets[i];
      const result = settled[i];
      if (!dataset || !result) continue;

      if (result.status === 'fulfilled') {
        succeeded.push(dataset.name);
      } else if (dataset.optional) {
        failedOptional.push(dataset.name);
        const msg = result.reason instanceof Error ? result.reason.message : String(result.reason);
        console.warn(
          `[WARN] Optional dataset ${dataset.name} failed, continuing without it: ${msg}`
        );
      } else {
        requiredFailures.push({ name: dataset.name, reason: result.reason });
      }
    }

    if (requiredFailures.length > 0) {
      const first = requiredFailures[0];
      throw first?.reason instanceof Error
        ? first.reason
        : new Error(`Required dataset ${first?.name} failed: ${String(first?.reason)}`);
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(
      `[DEBUG] Datasets fetched in ${elapsed}s for timestamp: ${timestamp} (${succeeded.length} ok, ${failedOptional.length} optional failed)`
    );
    return { succeeded, failedOptional };
  } catch (err) {
    console.error('[ERROR] fetchDatasets failed:', err);
    throw err;
  }
}
