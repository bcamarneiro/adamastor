import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type DiplomasDbClient, transformDiplomas } from './diplomas.js';
import {
  formatOfficialNumber,
  loadDiplomasFile,
  normalizeDiplomaRecords,
  normalizeList,
  type ParliamentDiploma,
  parseDiplomasJson,
} from './diplomas-helpers.js';

const fixturePath = join(import.meta.dir, '__fixtures__', 'diplomas.sample.json');
const sampleRawText = readFileSync(fixturePath, 'utf8');
const sampleRecords: ParliamentDiploma[] = parseDiplomasJson(sampleRawText);

/** In-memory Supabase mock verifying idempotent upserts and stale link deletion. */
function createMockDb() {
  const diplomas = new Map<string, Record<string, unknown>>();
  const links = new Map<string, Record<string, unknown>>();
  let seq = 1;

  const db: DiplomasDbClient = {
    from(table: string) {
      if (table === 'diplomas') {
        return {
          upsert(rows: Array<Record<string, unknown>>) {
            const saved: Array<{ id: string; external_id: string }> = [];
            for (const row of rows) {
              const ext = String(row.external_id);
              const existing = diplomas.get(ext);
              const id = existing ? String(existing.id) : `uuid-diploma-${seq++}`;
              diplomas.set(ext, { ...row, id });
              saved.push({ id, external_id: ext });
            }
            return {
              select() {
                return Promise.resolve({ data: saved, error: null });
              },
            };
          },
        };
      }

      if (table === 'diploma_initiatives') {
        return {
          upsert(rows: Array<Record<string, unknown>>) {
            for (const row of rows) {
              const key = `${row.diploma_id}::${row.initiative_external_id}`;
              links.set(key, { ...row });
            }
            return Promise.resolve({ error: null });
          },
          select() {
            return {
              in(_col: string, diplomaIds: string[]) {
                const set = new Set(diplomaIds);
                const rows = [...links.values()].filter((r) => set.has(String(r.diploma_id)));
                return Promise.resolve({ data: rows, error: null });
              },
            };
          },
          delete() {
            return {
              eq(_col: string, dipId: string) {
                return {
                  in(_iniCol: string, iniIds: string[]) {
                    const iniSet = new Set(iniIds);
                    for (const [key, row] of links.entries()) {
                      if (
                        String(row.diploma_id) === dipId &&
                        iniSet.has(String(row.initiative_external_id))
                      ) {
                        links.delete(key);
                      }
                    }
                    return Promise.resolve({ error: null });
                  },
                };
              },
            };
          },
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
  };

  return { db, diplomas, links };
}

describe('parseDiplomasJson, formatOfficialNumber & loadDiplomasFile', () => {
  it('strips UTF-8 BOM before parsing', () => {
    const parsed = parseDiplomasJson(`\uFEFF${sampleRawText}`);
    expect(parsed).toHaveLength(21);
  });

  it('normalises null, single object, and arrays uniformly', () => {
    expect(normalizeList(null)).toEqual([]);
    expect(normalizeList(undefined)).toEqual([]);
    expect(normalizeList({ IniId: '1' })).toEqual([{ IniId: '1' }]);
    expect(normalizeList([{ IniId: '1' }, { IniId: '2' }])).toEqual([
      { IniId: '1' },
      { IniId: '2' },
    ]);
  });

  it('joins Numero and Numero2 exactly as printed in the official journal', () => {
    expect(formatOfficialNumber('73', 'A')).toBe('73-A');
    expect(formatOfficialNumber('19', 'B')).toBe('19-B');
    expect(formatOfficialNumber('4', 'PL')).toBe('4-PL');
    expect(formatOfficialNumber('122', null)).toBe('122');
    expect(formatOfficialNumber(null, null)).toBeNull();
    expect(formatOfficialNumber('19', '-A')).toBe('19-A');
  });

  it('returns null only for ENOENT and throws on corrupt JSON', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'diplomas-load-test-'));
    try {
      const missing = await loadDiplomasFile(join(dir, 'does-not-exist.json'));
      expect(missing).toBeNull();

      const corruptPath = join(dir, 'corrupt.json');
      await writeFile(corruptPath, '{not valid json', 'utf8');
      await expect(loadDiplomasFile(corruptPath)).rejects.toThrow();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('normalizeDiplomaRecords (real XVII fixture)', () => {
  const { diplomas, initiativeLinks } = normalizeDiplomaRecords(sampleRecords);
  const byId = new Map(diplomas.map((d) => [d.external_id, d]));

  it('preserves Numero2 suffixes on Laws (5-A, 73-A, 19-A, 19-B) and Deliberações (4-PL)', () => {
    expect(byId.get('125303')?.number).toBe('5-A');
    expect(byId.get('105259')?.number).toBe('73-A');
    expect(byId.get('135563')?.number).toBe('19-A');
    expect(byId.get('135564')?.number).toBe('19-B');
    expect(byId.get('105019')?.number).toBe('4-PL');
    expect(byId.get('135585')?.number).toBe('1');
  });

  it('deduplicates Decreto->Lei, multi-Decreto chains, and Resolução->RAR without dropping records', () => {
    expect(diplomas).toHaveLength(21);

    // 125270 (Decreto 34/2026) became 125303 (Lei 5-A/2026)
    const lei = byId.get('125303');
    const dec = byId.get('125270');
    expect(dec?.superseded_by_external_id).toBe('125303');
    expect(lei?.superseded_by_external_id).toBeNull();
    expect(lei?.is_published_dr).toBe(true);
    expect(lei?.published_at).toBe('2026-01-28');
    expect(lei?.decree_external_id).toBe('125270');
    expect(lei?.decree_number).toBe('34');
    expect(lei?.dar_published_at).toBe('2026-01-08');

    // 105223 (Decreto 27/2025) became 105259 (Lei 73-A/2025, OE 2026)
    expect(byId.get('105223')?.superseded_by_external_id).toBe('105259');
    expect(byId.get('105259')?.superseded_by_external_id).toBeNull();

    // Multi-Decreto chain for Lei Orgânica 1/2026 (105163 & 125427 -> 135585)
    expect(byId.get('105163')?.superseded_by_external_id).toBe('135585');
    expect(byId.get('125427')?.superseded_by_external_id).toBe('135585');
    const leiOrg = byId.get('135585');
    expect(leiOrg?.superseded_by_external_id).toBeNull();
    expect(leiOrg?.decree_external_id).toBe('125427');
    expect(leiOrg?.decree_number).toBe('48');
    expect(leiOrg?.dar_published_at).toBe('2026-04-08');

    // Split-off Penal Code decrees sharing IniId 315160 are NOT merged into Lei Orgânica 1/2026;
    // earlier Decreto 18/2025 (105164) is superseded by re-approved Decreto 49/2026 (125428)
    expect(byId.get('105164')?.superseded_by_external_id).toBe('125428');
    expect(byId.get('125428')?.superseded_by_external_id).toBeNull();
    expect(byId.get('125428')?.is_published_dr).toBe(false);

    // Resolução 135848 became Resolução da Assembleia da República 224/2026 (135887)
    expect(byId.get('135848')?.superseded_by_external_id).toBe('135887');
    expect(byId.get('135887')?.superseded_by_external_id).toBeNull();
    expect(byId.get('135887')?.dar_published_at).toBe('2026-07-23');
  });

  it('skips rectifications when propagating DAR publication date (RAR 140/2025)', () => {
    // 105068 (RAR 140/2025, DR 2025-09-11) has paired Resolução 105041 (no DAR) and
    // rectification 105081 (DAR 2025-09-30). The rectification must NOT supply dar_published_at.
    const rar140 = byId.get('105068');
    expect(rar140?.published_at).toBe('2025-09-11');
    expect(rar140?.dar_published_at).toBeNull();
    expect(rar140?.decree_external_id).toBe('105041');
    expect(byId.get('105081')?.superseded_by_external_id).toBe('105068');

    // Genuine DAR-after-DR case (RAR 172/2025: DR 2025-11-04, DAR 2025-11-05) preserves both dates
    // honestly so the web UI can display "sem dados" for the DAR->DR interval with a note.
    const rar172 = byId.get('105161');
    expect(rar172?.published_at).toBe('2025-11-04');
    expect(rar172?.dar_published_at).toBe('2025-11-05');
  });

  it('handles records with no publication yet and empty LinkTexto', () => {
    const noPub = byId.get('125331');
    expect(noPub?.is_published_dr).toBe(false);
    expect(noPub?.published_at).toBeNull();
    expect(noPub?.dar_published_at).toBeNull();
    expect(noPub?.activity_date).toBeNull();
    expect(noPub?.publications).toEqual([]);

    expect(byId.get('135848')?.text_url).toBeNull();
    expect(byId.get('125303')?.text_url).toMatch(/^https:\/\/app\.parlamento\.pt\//);
  });

  it('sorts several publications chronologically (even when raw JSON is out of order)', () => {
    const dec18 = byId.get('105164');
    expect(dec18?.publications).toHaveLength(2);
    expect(dec18?.publications[0]?.date).toBe('2025-11-05');
    expect(dec18?.publications[1]?.date).toBe('2025-11-12');
    expect(dec18?.dar_published_at).toBe('2025-11-05');

    const rar = byId.get('135887');
    expect(rar?.publications).toHaveLength(2);
    expect(rar?.publications[0]?.date).toBe('2026-07-28');
    expect(rar?.publications[1]?.date).toBe('2026-08-06');
    expect(rar?.publications[1]?.observations).toContain('Retificação');
    expect(rar?.published_at).toBe('2026-07-28');
  });

  it('handles several originating initiatives and null AnoCivil fallback', () => {
    const leiLinks = initiativeLinks.filter((l) => l.diploma_external_id === '125303');
    expect(leiLinks).toHaveLength(6);
    expect(byId.get('136071')?.civil_year).toBe(2026);
  });

  it('handles single-object Iniciativas and Publicacao payloads', () => {
    const singleObjDiploma: ParliamentDiploma = {
      Id: '999001',
      Numero: '10',
      Numero2: 'A',
      Tipo: 'Lei',
      Tp: 'L',
      Titulo: 'Lei com objeto único',
      Sessao: '1',
      AnoCivil: '2026',
      Legislatura: 'XVII',
      LinkTexto: '',
      Iniciativas: { IniId: '888001', IniNr: '1', IniTipo: 'J', IniLinkTexto: null },
      Publicacao: {
        pubdt: '2026-06-01',
        pubNr: '105',
        pubTipo: 'DR I série',
        pubTp: 'M',
        URLDiario: 'http://data.dre.pt/eli/diario/1/105/2026/0/pt/html',
      },
    };

    const res = normalizeDiplomaRecords([singleObjDiploma]);
    expect(res.diplomas).toHaveLength(1);
    expect(res.diplomas[0]?.number).toBe('10-A');
    expect(res.diplomas[0]?.is_published_dr).toBe(true);
    expect(res.diplomas[0]?.published_at).toBe('2026-06-01');
    expect(res.initiativeLinks).toHaveLength(1);
    expect(res.initiativeLinks[0]?.initiative_external_id).toBe('888001');
  });
});

describe('transformDiplomas (idempotency, external links & stale link deletion)', () => {
  it('is idempotent across repeated runs and stores links even for initiatives absent from our DB', async () => {
    const { db, diplomas, links } = createMockDb();

    const first = await transformDiplomas(sampleRecords, db);
    const second = await transformDiplomas(sampleRecords, db);

    expect(first.failedBatches).toBe(0);
    expect(first.totalRaw).toBe(21);
    expect(first.deletedLinks).toBe(0);
    expect(second.upsertedDiplomas).toBe(first.upsertedDiplomas);
    expect(second.upsertedLinks).toBe(first.upsertedLinks);
    expect(second.deletedLinks).toBe(0);

    expect(diplomas.size).toBe(21);
    expect(links.size).toBe(first.upsertedLinks);

    const linkedExtIds = [...links.values()].map((l) => l.initiative_external_id);
    expect(linkedExtIds).toContain('315165');
    expect(linkedExtIds).toContain('315518');
    expect(linkedExtIds).toContain('315033');
  });

  it('deletes stale initiative links that disappeared from a valid non-empty source file', async () => {
    const { db, links } = createMockDb();
    const lei = sampleRecords.find((r) => r.Id === '125303');
    expect(lei).toBeDefined();
    if (!lei) return;

    // First sync: all 6 initiatives on Lei 5-A/2026
    await transformDiplomas([lei], db);
    expect(links.size).toBe(6);

    // Second sync: only 2 initiatives remain in source file -> 4 stale links removed
    const trimmedInis = Array.isArray(lei.Iniciativas) ? lei.Iniciativas.slice(0, 2) : [];
    const second = await transformDiplomas([{ ...lei, Iniciativas: trimmedInis }], db);
    expect(second.deletedLinks).toBe(4);
    expect(links.size).toBe(2);

    // Empty file must NOT delete existing links
    const emptyRun = await transformDiplomas([], db);
    expect(emptyRun.deletedLinks).toBe(0);
    expect(links.size).toBe(2);
  });
});
