import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type DiplomasDbClient, transformDiplomas } from './diplomas.js';
import {
  normalizeDiplomaRecords,
  normalizeList,
  type ParliamentDiploma,
  parseDiplomasJson,
} from './diplomas-helpers.js';

const fixturePath = join(import.meta.dir, '__fixtures__', 'diplomas.sample.json');
const sampleRawText = readFileSync(fixturePath, 'utf8');
const sampleRecords: ParliamentDiploma[] = parseDiplomasJson(sampleRawText);

/** In-memory Supabase mock verifying idempotent upserts on conflict keys. */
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
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
  };

  return { db, diplomas, links };
}

describe('parseDiplomasJson & normalizeList', () => {
  it('strips UTF-8 BOM before parsing', () => {
    const parsed = parseDiplomasJson(`\uFEFF${sampleRawText}`);
    expect(parsed).toHaveLength(12);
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
});

describe('normalizeDiplomaRecords (real XVII fixture)', () => {
  const { diplomas, initiativeLinks } = normalizeDiplomaRecords(sampleRecords);
  const byId = new Map(diplomas.map((d) => [d.external_id, d]));

  it('deduplicates Decreto->Lei, multi-Decreto chains, and Resolução->RAR without dropping records', () => {
    expect(diplomas).toHaveLength(12);

    // 125270 (Decreto 34/2026) became 125303 (Lei 5/2026)
    const lei = byId.get('125303');
    const dec = byId.get('125270');
    expect(dec?.superseded_by_external_id).toBe('125303');
    expect(lei?.superseded_by_external_id).toBeNull();
    expect(lei?.is_published_dr).toBe(true);
    expect(lei?.published_at).toBe('2026-01-28');
    // DAR approval metadata propagated from paired Decreto onto the Lei
    expect(lei?.decree_external_id).toBe('125270');
    expect(lei?.decree_number).toBe('34');
    expect(lei?.dar_published_at).toBe('2026-01-08');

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

    // Total canonical in this 12-record fixture: 7
    // (125303 Lei, 135585 LO, 125428 Decreto, 135887 RAR, 136071 Decreto, 125331 Res, 105019 Delib)
    const canonical = diplomas.filter((d) => d.superseded_by_external_id === null);
    expect(canonical).toHaveLength(7);
  });

  it('handles records with no publication yet and empty LinkTexto', () => {
    const noPub = byId.get('125331');
    expect(noPub?.is_published_dr).toBe(false);
    expect(noPub?.published_at).toBeNull();
    expect(noPub?.dar_published_at).toBeNull();
    expect(noPub?.activity_date).toBeNull();
    expect(noPub?.publications).toEqual([]);

    // 135848 has LinkTexto: "" -> normalised to null
    expect(byId.get('135848')?.text_url).toBeNull();
    // 125303 has http://app.parlamento.pt/... -> upgraded to https
    expect(byId.get('125303')?.text_url).toMatch(/^https:\/\/app\.parlamento\.pt\//);
  });

  it('sorts several publications chronologically (even when raw JSON is out of order)', () => {
    // 105164 has 2025-11-12 before 2025-11-05 in raw JSON
    const dec18 = byId.get('105164');
    expect(dec18?.publications).toHaveLength(2);
    expect(dec18?.publications[0]?.date).toBe('2025-11-05');
    expect(dec18?.publications[1]?.date).toBe('2025-11-12');
    expect(dec18?.dar_published_at).toBe('2025-11-05');

    // 135887 has initial DR publication + Declaração de Retificação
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
    expect(leiLinks.map((l) => l.initiative_external_id)).toEqual([
      '315165',
      '315168',
      '315257',
      '315315',
      '315322',
      '315340',
    ]);

    // 136071 has AnoCivil: null, DAR date 2026-12-04 -> falls back to 2026
    expect(byId.get('136071')?.civil_year).toBe(2026);
  });

  it('handles single-object Iniciativas and Publicacao payloads', () => {
    const singleObjDiploma: ParliamentDiploma = {
      Id: '999001',
      Numero: '10',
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
    expect(res.diplomas[0]?.is_published_dr).toBe(true);
    expect(res.diplomas[0]?.published_at).toBe('2026-06-01');
    expect(res.initiativeLinks).toHaveLength(1);
    expect(res.initiativeLinks[0]?.initiative_external_id).toBe('888001');
  });
});

describe('transformDiplomas (idempotency & external initiative links)', () => {
  it('is idempotent across repeated runs and stores links even for initiatives absent from our DB', async () => {
    const { db, diplomas, links } = createMockDb();

    const first = await transformDiplomas(sampleRecords, db);
    const second = await transformDiplomas(sampleRecords, db);

    expect(first.failedBatches).toBe(0);
    expect(first.totalRaw).toBe(12);
    expect(first.totalCanonical).toBe(7);
    expect(first.supersededCount).toBe(5);
    expect(second.upsertedDiplomas).toBe(first.upsertedDiplomas);
    expect(second.upsertedLinks).toBe(first.upsertedLinks);

    // No duplicate rows after second run
    expect(diplomas.size).toBe(12);
    expect(links.size).toBe(first.upsertedLinks);

    // Initiative links stored by external_id without needing an existing `initiatives` row
    const linkedExtIds = [...links.values()].map((l) => l.initiative_external_id);
    expect(linkedExtIds).toContain('315165');
    expect(linkedExtIds).toContain('315518');
    expect(linkedExtIds).toContain('315033');
  });
});
