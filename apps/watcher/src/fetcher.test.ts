import { describe, expect, it } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatasetConfig } from './config.js';
import { fetchDatasets } from './fetcher.js';
import { checkAllDatasetsChangedWith } from './sync-state-helpers.js';

describe('fetchDatasets privacy & optionality', () => {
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
        snapshotPath: dir,
        fetchImpl: mockFetch,
        retries: 1,
        retryBaseDelayMs: 1,
      });

      expect(result.succeeded).toEqual(['registo_biografico']);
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

  it('does not abort fetchDatasets when an optional dataset fails (HTTP error or invalid JSON)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'fetcher-optional-'));
    try {
      const datasets: DatasetConfig[] = [
        { name: 'informacao_base', url: 'https://example.invalid/base' },
        { name: 'registo_biografico', url: 'https://example.invalid/registo', optional: true },
      ];

      // Case 1: HTTP 500 on optional dataset
      const fetchHttpError = (async (url: string | URL | Request) => {
        if (String(url).includes('registo')) {
          return new Response('server error', { status: 500 });
        }
        return new Response(JSON.stringify({ Deputados: [] }), { status: 200 });
      }) as unknown as typeof fetch;

      const res1 = await fetchDatasets('ts1', {
        datasets,
        snapshotPath: dir,
        fetchImpl: fetchHttpError,
        retries: 1,
        retryBaseDelayMs: 1,
      });

      expect(res1.succeeded).toEqual(['informacao_base']);
      expect(res1.failedOptional).toEqual(['registo_biografico']);
      expect(existsSync(join(dir, 'ts1', 'informacao_base.json'))).toBe(true);
      expect(existsSync(join(dir, 'ts1', 'registo_biografico.json'))).toBe(false);

      // Case 2: malformed JSON on optional dataset (must not write raw file or reject)
      const fetchBadJson = (async (url: string | URL | Request) => {
        if (String(url).includes('registo')) {
          return new Response('<html>CadDtNascimento broken</html>', { status: 200 });
        }
        return new Response(JSON.stringify({ Deputados: [] }), { status: 200 });
      }) as unknown as typeof fetch;

      const res2 = await fetchDatasets('ts2', {
        datasets,
        snapshotPath: dir,
        fetchImpl: fetchBadJson,
        retries: 1,
        retryBaseDelayMs: 1,
      });

      expect(res2.succeeded).toEqual(['informacao_base']);
      expect(res2.failedOptional).toEqual(['registo_biografico']);
      expect(existsSync(join(dir, 'ts2', 'registo_biografico.json'))).toBe(false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('still rejects fetchDatasets when a required dataset fails', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'fetcher-required-'));
    try {
      const datasets: DatasetConfig[] = [
        { name: 'informacao_base', url: 'https://example.invalid/base' },
      ];
      const failingFetch = (async () =>
        new Response('down', { status: 500 })) as unknown as typeof fetch;

      await expect(
        fetchDatasets('ts1', {
          datasets,
          snapshotPath: dir,
          fetchImpl: failingFetch,
          retries: 1,
          retryBaseDelayMs: 1,
        })
      ).rejects.toThrow();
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
