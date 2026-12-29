import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  type InterestsDbClient,
  type ParliamentRegistoBiograficoRecord,
  parseRegistoBiografico,
  stripBom,
  syncDeputyInterestsWithDb,
  transformRegistoBiograficoRecords,
} from './interests-helpers.js';

const FIXTURE_PATH = join(import.meta.dir, '__fixtures__', 'registo-biografico-sample.json');
const FIXTURE_RAW = readFileSync(FIXTURE_PATH, 'utf8');

const DEPUTY_MAP = new Map<number, string>([
  [8246, '11111111-1111-4111-8111-111111111111'],
  [6371, '22222222-2222-4222-8222-222222222222'],
]);

describe('parseRegistoBiografico', () => {
  it('strips a leading UTF-8 BOM and parses the real two-deputy fixture', () => {
    const withBom = `\uFEFF${FIXTURE_RAW}`;
    expect(stripBom(withBom).startsWith('[')).toBe(true);

    const parsed = parseRegistoBiografico(withBom);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.CadId).toBe(8246);
    expect(parsed[1]?.CadId).toBe(6371);
  });

  it('wraps a single top-level object into a one-element array', () => {
    const single = JSON.stringify({ CadId: 8246, CadProfissao: 'Economista' });
    const parsed = parseRegistoBiografico(single);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.CadProfissao).toBe('Economista');
  });
});

describe('transformRegistoBiograficoRecords', () => {
  it('transforms two real deputies public records accurately', () => {
    const records = parseRegistoBiografico(FIXTURE_RAW);
    const result = transformRegistoBiograficoRecords(records, DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T20:00:00.000Z',
    });

    expect(result.matchedCount).toBe(2);
    expect(result.unmatchedCount).toBe(0);
    expect(result.profiles).toHaveLength(2);

    const profileA = result.profiles.find((p) => p.cadastro_id === 8246);
    expect(profileA).toEqual({
      deputy_id: '11111111-1111-4111-8111-111111111111',
      cadastro_id: 8246,
      legislature: 17,
      profession: 'Gestora de MKT e Comunicação',
      source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=8246',
      synced_at: '2026-12-29T20:00:00.000Z',
    });

    // Positions: 2 for first deputy (1 current, 1 former) + 3 for second deputy (1 current, 2 former)
    expect(result.positions).toHaveLength(5);
    const currentPositions = result.positions.filter((p) => !p.is_former);
    const formerPositions = result.positions.filter((p) => p.is_former);
    expect(currentPositions).toHaveLength(2);
    expect(formerPositions).toHaveLength(3);

    // Parliamentary organs: excludes XVI legislature entry, trims and deduplicates roles
    const deputyAOrgans = result.organs.filter(
      (o) => o.deputy_id === '11111111-1111-4111-8111-111111111111'
    );
    expect(deputyAOrgans.filter((o) => o.organ_type === 'commission')).toHaveLength(3);
    expect(deputyAOrgans.filter((o) => o.organ_type === 'working_group')).toHaveLength(2);
    expect(deputyAOrgans.filter((o) => o.organ_type === 'subcommission')).toHaveLength(1);

    const gtWithRole = deputyAOrgans.find((o) => o.organ_external_id === 8471);
    expect(gtWithRole?.roles).toEqual(['Coordenador']); // trailing whitespace trimmed

    const deputyBOrgans = result.organs.filter(
      (o) => o.deputy_id === '22222222-2222-4222-8222-222222222222'
    );
    // XVI entry (orgId 7001) must be excluded
    expect(deputyBOrgans.find((o) => o.organ_external_id === 7001)).toBeUndefined();
    const cdn = deputyBOrgans.find((o) => o.organ_external_id === 8449);
    expect(cdn?.roles).toEqual(['Vice-Presidente']); // duplicates collapsed
    expect(cdn?.membership_type).toBe('Efetivo');
  });

  it('handles single-object fields instead of arrays and null values', () => {
    const record: ParliamentRegistoBiograficoRecord = {
      CadId: '8246',
      CadProfissao: '  ',
      CadCargosFuncoes: {
        FunId: '999',
        FunDes: 'Vereador',
        FunAntiga: 'N',
        FunOrdem: '1',
      },
      CadActividadeOrgaos: {
        actividadeCom: {
          orgId: '8450',
          orgSigla: 'COFAP',
          orgDes: 'Comissão de Orçamento',
          legDes: 'XVII',
          timDes: 'Suplente',
          cargoDes: { tiaDes: 'CGP' },
        },
        actividadeGT: null,
        actividadeSCom: null,
      },
    };

    const result = transformRegistoBiograficoRecords([record], DEPUTY_MAP, {
      syncedAt: '2026-12-29T20:00:00.000Z',
    });

    expect(result.profiles[0]?.profession).toBeNull();
    expect(result.positions).toHaveLength(1);
    expect(result.positions[0]?.is_former).toBe(false);
    expect(result.organs).toHaveLength(1);
    expect(result.organs[0]?.roles).toEqual(['CGP']);
    expect(result.organs[0]?.membership_type).toBe('Suplente');
  });

  it('strictly drops private personal fields (birth date, marital status, spouse/family, address, contacts)', () => {
    const forbiddenInput: ParliamentRegistoBiograficoRecord = {
      CadId: 8246,
      CadProfissao: 'Jurista',
      CadDtNascimento: '1970-05-14',
      CadSexo: 'F',
      CadEstadoCivil: 'Casada',
      CadConjuge: 'Sample Spouse Name',
      CadFamilia: 'Sample Family Member',
      CadNomePai: 'Sample Father',
      CadNomeMae: 'Sample Mother',
      CadMorada: 'Rua Exemplo 123, Lisboa',
      CadCodigoPostal: '1000-001',
      CadTelefone: '+351 210 000 000',
      CadTelemovel: '+351 910 000 000',
      CadEmail: 'sample@example.invalid',
      CadContacto: 'contact@example.invalid',
      CadCargosFuncoes: [
        {
          FunId: 1001,
          FunDes: 'Membro de conselho municipal',
          FunAntiga: 'N',
          FunOrdem: 1,
        },
      ],
      CadActividadeOrgaos: {
        actividadeCom: [
          {
            orgId: 8454,
            orgSigla: 'CEC',
            orgDes: 'Comissão de Educação e Ciência',
            legDes: 'XVII',
            timDes: 'Efetivo',
            cargoDes: null,
          },
        ],
      },
    };

    const result = transformRegistoBiograficoRecords([forbiddenInput], DEPUTY_MAP, {
      syncedAt: '2026-12-29T20:00:00.000Z',
    });

    const serialized = JSON.stringify(result);

    // None of the forbidden keys or values may appear anywhere in output rows
    const forbiddenFragments = [
      'CadDtNascimento',
      'birth_date',
      '1970-05-14',
      'CadSexo',
      'CadEstadoCivil',
      'marital',
      'Casada',
      'CadConjuge',
      'spouse',
      'Sample Spouse Name',
      'CadFamilia',
      'Sample Family Member',
      'CadNomePai',
      'Sample Father',
      'CadNomeMae',
      'Sample Mother',
      'CadMorada',
      'address',
      'Rua Exemplo 123',
      '1000-001',
      'CadTelefone',
      'CadTelemovel',
      '210 000 000',
      '910 000 000',
      'CadEmail',
      'sample@example.invalid',
      'CadContacto',
      'contact@example.invalid',
    ];

    for (const fragment of forbiddenFragments) {
      expect(serialized).not.toContain(fragment);
    }

    // Confirm only exact allowlisted columns exist on each output table row
    expect(Object.keys(result.profiles[0] ?? {}).sort()).toEqual([
      'cadastro_id',
      'deputy_id',
      'legislature',
      'profession',
      'source_url',
      'synced_at',
    ]);
    expect(Object.keys(result.positions[0] ?? {}).sort()).toEqual([
      'deputy_id',
      'description',
      'external_id',
      'is_former',
      'legislature',
      'sort_order',
      'synced_at',
    ]);
    expect(Object.keys(result.organs[0] ?? {}).sort()).toEqual([
      'deputy_id',
      'legislature',
      'membership_type',
      'organ_acronym',
      'organ_external_id',
      'organ_name',
      'organ_type',
      'roles',
      'synced_at',
    ]);
  });
});

describe('transformDeputyInterests idempotency', () => {
  it('upserts the same keys idempotently across repeated runs and prunes stale items', async () => {
    const store = new Map<string, Map<string, Record<string, unknown>>>([
      ['deputy_declared_profiles', new Map()],
      ['deputy_declared_positions', new Map()],
      ['deputy_parliamentary_organs', new Map()],
    ]);

    const mockDb = {
      from(table: string) {
        return {
          upsert(rows: Record<string, unknown>[], opts: { onConflict: string }) {
            const tableMap = store.get(table);
            const conflictCols = opts.onConflict.split(',');
            for (const row of rows) {
              const key = conflictCols.map((c) => String(row[c])).join('|');
              tableMap?.set(key, row);
            }
            return Promise.resolve({ error: null });
          },
          delete() {
            let eqLeg: number | null = null;
            let inIds: string[] = [];
            return {
              eq(_col: string, val: number) {
                eqLeg = val;
                return this;
              },
              in(_col: string, vals: string[]) {
                inIds = vals;
                return this;
              },
              lt(_col: string, cutoff: string) {
                const tableMap = store.get(table);
                if (tableMap) {
                  for (const [key, row] of tableMap.entries()) {
                    if (
                      row.legislature === eqLeg &&
                      inIds.includes(String(row.deputy_id)) &&
                      String(row.synced_at) < cutoff
                    ) {
                      tableMap.delete(key);
                    }
                  }
                }
                return Promise.resolve({ error: null });
              },
            };
          },
        };
      },
    };

    const records = parseRegistoBiografico(FIXTURE_RAW);
    const db = mockDb as unknown as InterestsDbClient;

    // Run 1
    const first = await syncDeputyInterestsWithDb(db, records, DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T10:00:00.000Z',
    });

    expect(first.failed).toBe(0);
    expect(store.get('deputy_declared_profiles')?.size).toBe(2);
    expect(store.get('deputy_declared_positions')?.size).toBe(5);
    expect(store.get('deputy_parliamentary_organs')?.size).toBe(10);

    // Run 2 with identical input: row counts stay identical (idempotent)
    const second = await syncDeputyInterestsWithDb(db, records, DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T11:00:00.000Z',
    });

    expect(second.failed).toBe(0);
    expect(store.get('deputy_declared_profiles')?.size).toBe(2);
    expect(store.get('deputy_declared_positions')?.size).toBe(5);
    expect(store.get('deputy_parliamentary_organs')?.size).toBe(10);

    // Run 3 with one position removed: stale row is pruned cleanly
    const reduced = structuredClone(records);
    if (Array.isArray(reduced[0]?.CadCargosFuncoes)) {
      reduced[0].CadCargosFuncoes = reduced[0].CadCargosFuncoes.slice(0, 1);
    }
    const third = await syncDeputyInterestsWithDb(db, reduced, DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T12:00:00.000Z',
    });

    expect(third.failed).toBe(0);
    expect(store.get('deputy_declared_positions')?.size).toBe(4);
  });
});
