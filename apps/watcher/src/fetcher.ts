import { mkdir, open, rename, unlink, writeFile } from 'node:fs/promises';
import { DATASETS, type DatasetConfig, POLITENESS_UA, SNAPSHOT_PATH } from './config.js';
import { sanitizeRegistoBiograficoSnapshot } from './transform/interests-helpers.js';

const MAX_RETRIES = 3;
const INITIAL_DELAY_MS = 1000;

export interface FetchDatasetsOptions {
  datasets?: DatasetConfig[];
  snapshotBasePath?: string;
  fetchFn?: typeof fetch;
  retries?: number;
  initialDelayMs?: number;
}

export interface FetchDatasetsResult {
  downloaded: string[];
  failedOptional: Array<{ name: string; error: string }>;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  fetchFn: typeof fetch,
  retries = MAX_RETRIES,
  initialDelayMs = INITIAL_DELAY_MS
): Promise<Response> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetchFn(url, options);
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
      const delay = initialDelayMs * 2 ** (attempt - 1);
      console.log(`[DEBUG] Retrying in ${delay}ms...`);
      await sleep(delay);
    }
  }

  throw lastError || new Error('Fetch failed after retries');
}

async function fetchSingleDataset(
  dataset: DatasetConfig,
  timestamp: string,
  snapshotBasePath: string,
  fetchFn: typeof fetch,
  retries: number,
  initialDelayMs: number
): Promise<void> {
  console.log(`[DEBUG] Fetching dataset: ${dataset.name} from ${dataset.url}`);
  const res = await fetchWithRetry(
    dataset.url,
    { headers: { 'user-agent': POLITENESS_UA } },
    fetchFn,
    retries,
    initialDelayMs
  );
  if (!res.ok) throw new Error(`${dataset.name} download failed ${res.status}`);

  const filePath = `${snapshotBasePath}/${timestamp}/${dataset.name}.json`;
  const partPath = `${filePath}.part`;

  // Privacy: strip registo_biografico to allowlisted public-role keys and redact sensitive
  // free-text patterns in memory BEFORE anything is written to disk, validated, or archived.
  if (dataset.name === 'registo_biografico') {
    const rawText = await res.text();
    const sanitized = sanitizeRegistoBiograficoSnapshot(rawText);
    console.log(
      `[DEBUG] Writing sanitized registo_biografico (${sanitized.length} records) to: ${filePath}`
    );
    try {
      await writeFile(partPath, JSON.stringify(sanitized), 'utf8');
      await rename(partPath, filePath);
      console.log(`[DEBUG] Finished writing sanitized snapshot: ${filePath}`);
    } catch (err) {
      await unlink(partPath).catch(() => {});
      await unlink(filePath).catch(() => {});
      throw err;
    }
    return;
  }

  if (!res.body) throw new Error(`${dataset.name} response had no body`);

  console.log(`[DEBUG] Writing dataset to: ${filePath}`);

  // Stream to a temporary .part file and atomically rename on completion so a
  // mid-stream failure never leaves a partial .json file behind to be hashed
  // or stamped into sync_state.
  const handle = await open(partPath, 'w');
  const reader = res.body.getReader();
  let closed = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        await handle.write(value);
      }
    }
    await handle.close();
    closed = true;
    await rename(partPath, filePath);
    console.log(`[DEBUG] Finished writing: ${filePath}`);
  } catch (err) {
    await reader.cancel().catch(() => {});
    if (!closed) {
      await handle.close().catch(() => {});
    }
    await unlink(partPath).catch(() => {});
    await unlink(filePath).catch(() => {});
    throw err;
  }
}

export async function fetchDatasets(
  timestamp: string,
  options: FetchDatasetsOptions = {}
): Promise<FetchDatasetsResult> {
  const datasets = options.datasets ?? DATASETS;
  const snapshotBasePath = options.snapshotBasePath ?? SNAPSHOT_PATH;
  const fetchFn = options.fetchFn ?? fetch;
  const retries = options.retries ?? MAX_RETRIES;
  const initialDelayMs = options.initialDelayMs ?? INITIAL_DELAY_MS;

  try {
    console.log(`[DEBUG] Creating snapshot directory: ${snapshotBasePath}/${timestamp}`);
    await mkdir(`${snapshotBasePath}/${timestamp}`, { recursive: true });

    // Fetch all datasets in parallel; optional datasets warn and skip on failure
    // so they never abort the daily sync of core datasets.
    console.log(`[DEBUG] Fetching ${datasets.length} datasets in parallel...`);
    const startTime = Date.now();

    const settled = await Promise.allSettled(
      datasets.map((d) =>
        fetchSingleDataset(d, timestamp, snapshotBasePath, fetchFn, retries, initialDelayMs)
      )
    );

    const downloaded: string[] = [];
    const failedOptional: Array<{ name: string; error: string }> = [];
    const failedRequired: Array<{ name: string; reason: unknown }> = [];

    for (let i = 0; i < datasets.length; i++) {
      const dataset = datasets[i];
      const outcome = settled[i];
      if (!dataset || !outcome) continue;

      if (outcome.status === 'fulfilled') {
        downloaded.push(dataset.name);
      } else if (dataset.optional) {
        const message =
          outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
        console.warn(
          `[WARN] Optional dataset ${dataset.name} download failed, skipping: ${message}`
        );
        failedOptional.push({ name: dataset.name, error: message });
      } else {
        failedRequired.push({ name: dataset.name, reason: outcome.reason });
      }
    }

    if (failedRequired.length > 0) {
      throw failedRequired[0]?.reason ?? new Error('Required dataset fetch failed');
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(
      `[DEBUG] Fetched ${downloaded.length}/${datasets.length} datasets in ${elapsed}s for timestamp: ${timestamp}`
    );

    return { downloaded, failedOptional };
  } catch (err) {
    console.error('[ERROR] fetchDatasets failed:', err);
    throw err;
  }
}
