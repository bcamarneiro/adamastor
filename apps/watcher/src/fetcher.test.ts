import { describe, expect, it } from 'bun:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchDatasets } from './fetcher.js';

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
