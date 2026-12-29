import { describe, expect, it } from 'bun:test';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchDatasets } from './fetcher.js';
import {
  checkAllDatasetsChanged,
  type SyncStateDbClient,
  updateAllSyncStates,
} from './sync-state.js';

function createMockSyncStateDb(
  initial: Record<string, { hash: string; last_synced_at: string }> = {}
) {
  const rows = new Map<string, Record<string, unknown>>(
    Object.entries(initial).map(([dataset, data]) => [dataset, { dataset, ...data }])
  );
  const upsertedDatasets: string[] = [];

  const db: SyncStateDbClient = {
    from(table: string) {
      if (table !== 'sync_state') throw new Error(`Unexpected table: ${table}`);
      return {
        select() {
          return {
            eq(_col: string, dataset: string) {
              return {
                single() {
                  const row = rows.get(dataset);
                  if (!row) {
                    return Promise.resolve({ data: null, error: { code: 'PGRST116' } });
                  }
                  return Promise.resolve({ data: row, error: null });
                },
              };
            },
          };
        },
        upsert(record: Record<string, unknown>) {
          const dataset = String(record.dataset);
          upsertedDatasets.push(dataset);
          rows.set(dataset, { ...rows.get(dataset), ...record });
          return Promise.resolve({ error: null });
        },
      };
    },
  };

  return { db, rows, upsertedDatasets };
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

describe('fetchDatasets', () => {
  it('succeeds when an optional dataset (diplomas) fails to download', async () => {
    const baseDir = await mkdtemp(join(tmpdir(), 'watcher-fetch-test-'));
    try {
      const mockFetch = (async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes('diplomas')) {
          return new Response('Service Unavailable', { status: 503 });
        }
        return new Response('[{"ok":true}]', { status: 200 });
      }) as typeof fetch;

      const result = await fetchDatasets('2026-12-29T00-00-00Z', {
        datasets: [
          { name: 'iniciativas', url: 'https://example.test/iniciativas.json' },
          { name: 'diplomas', url: 'https://example.test/diplomas.json', optional: true },
        ],
        snapshotBasePath: baseDir,
        fetchFn: mockFetch,
        retries: 1,
        initialDelayMs: 1,
      });

      expect(result.downloaded).toEqual(['iniciativas']);
      expect(result.failedOptional).toHaveLength(1);
      expect(result.failedOptional[0]?.name).toBe('diplomas');

      const saved = await readFile(
        join(baseDir, '2026-12-29T00-00-00Z', 'iniciativas.json'),
        'utf8'
      );
      expect(saved).toBe('[{"ok":true}]');
    } finally {
      await rm(baseDir, { recursive: true, force: true });
    }
  });

  it('deletes partial diplomas.json on mid-stream failure and does not stamp sync_state for diplomas', async () => {
    const baseDir = await mkdtemp(join(tmpdir(), 'watcher-fetch-midstream-'));
    const ts = '2026-12-29T06-00-00Z';
    try {
      const mockFetch = (async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes('diplomas')) {
          const encoder = new TextEncoder();
          let sent = false;
          const brokenStream = new ReadableStream<Uint8Array>({
            pull(controller) {
              if (!sent) {
                sent = true;
                controller.enqueue(
                  encoder.encode('[{"Id":"125303","Tipo":"Lei","Titulo":"Parcial')
                );
              } else {
                controller.error(new Error('ECONNRESET mid-stream'));
              }
            },
          });
          return new Response(brokenStream, { status: 200 });
        }
        return new Response('[{"IniId":"1"}]', { status: 200 });
      }) as typeof fetch;

      const fetchResult = await fetchDatasets(ts, {
        datasets: [
          { name: 'iniciativas', url: 'https://example.test/iniciativas.json' },
          { name: 'diplomas', url: 'https://example.test/diplomas.json', optional: true },
        ],
        snapshotBasePath: baseDir,
        fetchFn: mockFetch,
        retries: 1,
        initialDelayMs: 1,
      });

      expect(fetchResult.downloaded).toEqual(['iniciativas']);
      expect(fetchResult.failedOptional).toHaveLength(1);
      expect(fetchResult.failedOptional[0]?.name).toBe('diplomas');

      const snapshotDir = join(baseDir, ts);
      // Partial diplomas.json and .part temp file must NOT exist on disk
      expect(await fileExists(join(snapshotDir, 'diplomas.json'))).toBe(false);
      expect(await fileExists(join(snapshotDir, 'diplomas.json.part'))).toBe(false);
      expect(await fileExists(join(snapshotDir, 'iniciativas.json'))).toBe(true);

      // Sync state check & update must stamp iniciativas, and leave diplomas's old date untouched
      const oldDiplomasTimestamp = '2026-12-20T07:00:00.000Z';
      const { db, rows, upsertedDatasets } = createMockSyncStateDb({
        diplomas: { hash: 'old-hash', last_synced_at: oldDiplomasTimestamp },
      });

      const changes = await checkAllDatasetsChanged(snapshotDir, ['iniciativas', 'diplomas'], db);
      expect(changes.has('iniciativas')).toBe(true);
      expect(changes.has('diplomas')).toBe(false);

      await updateAllSyncStates(changes, db);
      expect(upsertedDatasets).toEqual(['iniciativas']);
      expect(rows.get('diplomas')?.last_synced_at).toBe(oldDiplomasTimestamp);
    } finally {
      await rm(baseDir, { recursive: true, force: true });
    }
  });

  it('throws when a required dataset fails to download', async () => {
    const baseDir = await mkdtemp(join(tmpdir(), 'watcher-fetch-test-'));
    try {
      const mockFetch = (async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes('iniciativas')) {
          return new Response('Not Found', { status: 404 });
        }
        return new Response('[]', { status: 200 });
      }) as typeof fetch;

      await expect(
        fetchDatasets('2026-12-29T00-00-00Z', {
          datasets: [
            { name: 'iniciativas', url: 'https://example.test/iniciativas.json' },
            { name: 'diplomas', url: 'https://example.test/diplomas.json', optional: true },
          ],
          snapshotBasePath: baseDir,
          fetchFn: mockFetch,
          retries: 1,
          initialDelayMs: 1,
        })
      ).rejects.toThrow('HTTP 404');
    } finally {
      await rm(baseDir, { recursive: true, force: true });
    }
  });
});
