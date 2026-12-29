import { describe, expect, it } from 'bun:test';
import { existsSync } from 'node:fs';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatasetConfig } from './config.js';
import { fetchDatasets } from './fetcher.js';
import {
  checkAllDatasetsChanged,
  type SyncStateDbClient,
  updateAllSyncStates,
} from './sync-state.js';
import { checkAllDatasetsChangedWith } from './sync-state-helpers.js';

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
      expect(await fileExists(join(snapshotDir, 'diplomas.json'))).toBe(false);
      expect(await fileExists(join(snapshotDir, 'diplomas.json.part'))).toBe(false);
      expect(await fileExists(join(snapshotDir, 'iniciativas.json'))).toBe(true);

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

describe('fetchDatasets privacy & optionality for registo_biografico', () => {
  it('strips registo_biografico to allowlisted keys and redacts content BEFORE writing to disk', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'fetcher-privacy-'));
    try {
      const datasets: DatasetConfig[] = [
        {
          name: 'registo_biografico',
          url: 'https://example.invalid/registo',
          optional: true,
        },
      ];

      const rawDownload = JSON.stringify([
        {
          CadId: 90001,
          CadNomeCompleto: 'Nome Privado',
          CadDtNascimento: '1975-03-20',
          CadSexo: 'M',
          CadMorada: 'Rua Secreta 1',
          CadTelefone: '912345678',
          CadEmail: 'privado@exemplo.pt',
          CadProfissao: 'Engenheiro',
          CadCargosFuncoes: [
            {
              FunId: 101,
              FunDes: 'Conselho (2015-2019) contacto 912 345 678 http://www.exemplo.pt',
              FunAntiga: 'S',
              FunOrdem: 1,
            },
          ],
          CadActividadeOrgaos: {
            actividadeCom: null,
            actividadeGT: null,
            actividadeSCom: null,
          },
        },
      ]);

      const mockFetch = (async () =>
        new Response(rawDownload, { status: 200 })) as unknown as typeof fetch;

      const result = await fetchDatasets('2026-12-29T00-00-00Z', {
        datasets,
        snapshotBasePath: dir,
        fetchFn: mockFetch,
        retries: 1,
        initialDelayMs: 1,
      });

      expect(result.downloaded).toEqual(['registo_biografico']);
      expect(result.failedOptional).toEqual([]);

      const storedRaw = await readFile(
        join(dir, '2026-12-29T00-00-00Z', 'registo_biografico.json'),
        'utf8'
      );
      const stored = JSON.parse(storedRaw) as Array<Record<string, unknown>>;

      expect(stored).toHaveLength(1);
      expect(Object.keys(stored[0] ?? {}).sort()).toEqual([
        'CadActividadeOrgaos',
        'CadCargosFuncoes',
        'CadId',
        'CadProfissao',
      ]);
      expect(storedRaw).not.toContain('CadDtNascimento');
      expect(storedRaw).not.toContain('1975-03-20');
      expect(storedRaw).not.toContain('CadSexo');
      expect(storedRaw).not.toContain('CadNomeCompleto');
      expect(storedRaw).not.toContain('CadMorada');
      expect(storedRaw).not.toContain('912345678');
      expect(storedRaw).not.toContain('912 345 678');
      expect(storedRaw).not.toContain('privado@exemplo.pt');
      expect(storedRaw).not.toContain('http://www.exemplo.pt');
      expect(storedRaw).toContain('(2015-2019)');
      expect(storedRaw).toContain('[removido]');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('does not abort fetchDatasets when registo_biografico fails (HTTP error or invalid JSON)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'fetcher-optional-'));
    try {
      const datasets: DatasetConfig[] = [
        { name: 'informacao_base', url: 'https://example.invalid/base' },
        { name: 'registo_biografico', url: 'https://example.invalid/registo', optional: true },
      ];

      const fetchHttpError = (async (url: string | URL | Request) => {
        if (String(url).includes('registo')) {
          return new Response('server error', { status: 500 });
        }
        return new Response(JSON.stringify({ Deputados: [] }), { status: 200 });
      }) as unknown as typeof fetch;

      const res1 = await fetchDatasets('ts1', {
        datasets,
        snapshotBasePath: dir,
        fetchFn: fetchHttpError,
        retries: 1,
        initialDelayMs: 1,
      });

      expect(res1.downloaded).toEqual(['informacao_base']);
      expect(res1.failedOptional.map((f) => f.name)).toEqual(['registo_biografico']);
      expect(existsSync(join(dir, 'ts1', 'informacao_base.json'))).toBe(true);
      expect(existsSync(join(dir, 'ts1', 'registo_biografico.json'))).toBe(false);

      const fetchBadJson = (async (url: string | URL | Request) => {
        if (String(url).includes('registo')) {
          return new Response('<html>CadDtNascimento broken</html>', { status: 200 });
        }
        return new Response(JSON.stringify({ Deputados: [] }), { status: 200 });
      }) as unknown as typeof fetch;

      const res2 = await fetchDatasets('ts2', {
        datasets,
        snapshotBasePath: dir,
        fetchFn: fetchBadJson,
        retries: 1,
        initialDelayMs: 1,
      });

      expect(res2.downloaded).toEqual(['informacao_base']);
      expect(res2.failedOptional.map((f) => f.name)).toEqual(['registo_biografico']);
      expect(existsSync(join(dir, 'ts2', 'registo_biografico.json'))).toBe(false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('checkAllDatasetsChangedWith optionality', () => {
  it('skips a missing optional dataset without aborting required datasets', async () => {
    const result = await checkAllDatasetsChangedWith(
      '/tmp/fake-snapshot',
      ['informacao_base', 'registo_biografico'],
      async (_filePath, dataset) => {
        if (dataset === 'registo_biografico') {
          throw Object.assign(new Error('ENOENT: no such file'), { code: 'ENOENT' });
        }
        return { hasChanged: true, currentHash: 'abc123', fileSize: 42 };
      },
      new Set(['registo_biografico'])
    );

    expect(result.has('informacao_base')).toBe(true);
    expect(result.has('registo_biografico')).toBe(false);
  });

  it('still throws when a required dataset fails in change check', async () => {
    await expect(
      checkAllDatasetsChangedWith(
        '/tmp/fake-snapshot',
        ['informacao_base'],
        async () => {
          throw new Error('ENOENT');
        },
        new Set(['registo_biografico'])
      )
    ).rejects.toThrow('ENOENT');
  });
});
