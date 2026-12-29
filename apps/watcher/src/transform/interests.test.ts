import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  cleanText,
  type InterestsDbClient,
  loadOptionalRegistoBiografico,
  type ParliamentRegistoBiograficoRecord,
  parseRegistoBiografico,
  redactSensitiveText,
  sanitizeRegistoBiograficoSnapshot,
  shouldPruneStaleProfiles,
  stripBom,
  syncDeputyInterestsWithDb,
  transformRegistoBiograficoRecords,
} from './interests-helpers.js';

const FIXTURE_PATH = join(import.meta.dir, '__fixtures__', 'registo-biografico-sample.json');
const FIXTURE_RAW = readFileSync(FIXTURE_PATH, 'utf8');

const DEPUTY_MAP = new Map<number, string>([
  [90001, '11111111-1111-4111-8111-111111111111'],
  [90002, '22222222-2222-4222-8222-222222222222'],
]);

function createMockDb(options?: { failTable?: string; failCount?: boolean }) {
  const store = new Map<string, Map<string, Record<string, unknown>>>([
    ['deputy_declared_profiles', new Map()],
    ['deputy_declared_positions', new Map()],
    ['deputy_parliamentary_organs', new Map()],
  ]);

  const db: InterestsDbClient = {
    from(table: string) {
      return {
        select() {
          return {
            eq(_col: string, val: unknown) {
              if (options?.failCount) {
                return Promise.resolve({ count: null, error: { message: 'count failed' } });
              }
              const tableMap = store.get(table);
              let count = 0;
              if (tableMap) {
                for (const row of tableMap.values()) {
                  if (row.legislature === val) count++;
                }
              }
              return Promise.resolve({ count, error: null });
            },
          };
        },
        upsert(rows: Record<string, unknown>[], opts: { onConflict: string }) {
          if (options?.failTable === table) {
            return Promise.resolve({ error: { message: 'simulated upsert error' } });
          }
          const tableMap = store.get(table);
          const conflictCols = opts.onConflict.split(',');
          for (const row of rows) {
            const key = conflictCols.map((c) => String(row[c])).join('|');
            tableMap?.set(key, row);
          }
          return Promise.resolve({ error: null });
        },
        delete() {
          return {
            eq(_col: string, val: unknown) {
              const eqLeg = val as number;
              return {
                lt(_ltCol: string, cutoff: unknown) {
                  const tableMap = store.get(table);
                  if (tableMap) {
                    for (const [key, row] of tableMap.entries()) {
                      if (row.legislature === eqLeg && String(row.synced_at) < String(cutoff)) {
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
    },
  };

  return { store, db };
}

describe('redactSensitiveText / cleanText', () => {
  it('redacts 9+ digit sequences (plain, spaced, dotted, dashed, with country code)', () => {
    expect(redactSensitiveText('NIF 123456789 registado')).toBe('NIF [removido] registado');
    expect(redactSensitiveText('Tel: 912 345 678')).toBe('Tel: [removido]');
    expect(redactSensitiveText('Contacto 912.345.678')).toBe('Contacto [removido]');
    expect(redactSensitiveText('Fax 213-456-789')).toBe('Fax [removido]');
    expect(redactSensitiveText('Linha +351 213 456 789')).toBe('Linha [removido]');
    expect(redactSensitiveText('Conta 123456789012')).toBe('Conta [removido]');
  });

  it('redacts email addresses and URLs while preserving surrounding punctuation', () => {
    expect(redactSensitiveText('Escrever para pessoa.exemplo@dominio.pt hoje')).toBe(
      'Escrever para [removido] hoje'
    );
    expect(redactSensitiveText('Presidente (http://www.exemplo.org/perfil/)')).toBe(
      'Presidente ([removido])'
    );
    expect(redactSensitiveText('Ver https://exemplo.pt/docs, e www.exemplo.pt.')).toBe(
      'Ver [removido], e [removido].'
    );
  });

  it('preserves years like 2019 and date ranges like 2015-2019', () => {
    expect(cleanText('Mandato em 2019')).toBe('Mandato em 2019');
    expect(cleanText('Consultor (2015-2019)')).toBe('Consultor (2015-2019)');
    expect(cleanText('Direção 2015 - 2019')).toBe('Direção 2015 - 2019');
    expect(cleanText('3.ª Comissão · Lei n.º 52/2019')).toBe('3.ª Comissão · Lei n.º 52/2019');
  });
});

describe('sanitizeRegistoBiograficoSnapshot', () => {
  it('strips raw records to only allowlisted keys and redacts free-text content', () => {
    const raw = JSON.stringify([
      {
        CadId: 90001.0,
        CadNomeCompleto: 'Nome Que Deve Ser Removido',
        CadDtNascimento: '1970-05-14',
        CadSexo: 'F',
        CadEstadoCivil: 'Casada',
        CadConjuge: 'Sample Spouse',
        CadFamilia: 'Sample Family',
        CadMorada: 'Rua Exemplo 123',
        CadTelefone: '+351 912 345 678',
        CadEmail: 'sample@example.invalid',
        CadHabilitacoes: [{ HabId: 1, HabDes: 'Direito' }],
        CadDeputadoLegis: [{ LegDes: 'XVII', CeDes: 'Lisboa' }],
        CadProfissao: 'Jurista (contato@exemplo.pt)',
        CadCargosFuncoes: [
          {
            FunId: 5001.0,
            FunDes: 'Membro (2015-2019) tel 912 345 678 https://exemplo.pt/org',
            FunAntiga: 'S',
            FunOrdem: 1,
            ExtraPrivateKey: 'should-drop',
          },
        ],
        CadActividadeOrgaos: {
          actividadeCom: [
            {
              orgId: 8101.0,
              orgSigla: 'CEC ',
              orgDes: 'Comissão de Educação ',
              legDes: 'XVII',
              timDes: 'Efetivo',
              cargoDes: [{ tiaDes: 'Vice-Presidente ', extra: 'nope' }],
              extraOrganKey: 'drop-me',
            },
          ],
          actividadeGT: null,
          actividadeSCom: null,
          extraGroup: [{ orgId: 9 }],
        },
      },
    ]);

    const sanitized = sanitizeRegistoBiograficoSnapshot(raw);
    expect(sanitized).toHaveLength(1);

    const rec = sanitized[0];
    expect(Object.keys(rec ?? {}).sort()).toEqual([
      'CadActividadeOrgaos',
      'CadCargosFuncoes',
      'CadId',
      'CadProfissao',
    ]);
    expect(rec?.CadProfissao).toBe('Jurista ([removido])');
    expect(rec?.CadCargosFuncoes?.[0]).toEqual({
      FunId: 5001,
      FunDes: 'Membro (2015-2019) tel [removido] [removido]',
      FunAntiga: 'S',
      FunOrdem: 1,
    });
    expect(Object.keys(rec?.CadActividadeOrgaos ?? {}).sort()).toEqual([
      'actividadeCom',
      'actividadeGT',
      'actividadeSCom',
    ]);
    expect(rec?.CadActividadeOrgaos?.actividadeCom?.[0]).toEqual({
      orgId: 8101,
      orgSigla: 'CEC',
      orgDes: 'Comissão de Educação',
      legDes: 'XVII',
      timDes: 'Efetivo',
      cargoDes: [{ tiaDes: 'Vice-Presidente' }],
    });

    const serialized = JSON.stringify(sanitized);
    for (const forbidden of [
      'CadDtNascimento',
      '1970-05-14',
      'CadSexo',
      'CadNomeCompleto',
      'CadEstadoCivil',
      'CadConjuge',
      'CadFamilia',
      'CadMorada',
      'CadTelefone',
      'CadEmail',
      'CadHabilitacoes',
      'CadDeputadoLegis',
      'ExtraPrivateKey',
      'extraOrganKey',
      'extraGroup',
      'contato@exemplo.pt',
      '912 345 678',
      'https://exemplo.pt/org',
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });
});

describe('parseRegistoBiografico & loadOptionalRegistoBiografico', () => {
  it('strips a leading UTF-8 BOM and parses the allowlisted fixture', () => {
    const withBom = `\uFEFF${FIXTURE_RAW}`;
    expect(stripBom(withBom).startsWith('[')).toBe(true);

    const parsed = parseRegistoBiografico(withBom);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.CadId).toBe(90001);
    expect(parsed[1]?.CadId).toBe(90002);

    // Confirm the committed fixture itself has only allowlisted top-level keys
    for (const rec of parsed) {
      expect(Object.keys(rec).sort()).toEqual([
        'CadActividadeOrgaos',
        'CadCargosFuncoes',
        'CadId',
        'CadProfissao',
      ]);
    }
  });

  it('wraps a single top-level object into a one-element array', () => {
    const single = JSON.stringify({ CadId: 90001, CadProfissao: 'Economista' });
    const parsed = parseRegistoBiografico(single);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.CadProfissao).toBe('Economista');
  });

  it('returns null without throwing when file is missing or contains invalid JSON', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'interests-load-'));
    try {
      expect(await loadOptionalRegistoBiografico(join(dir, 'missing.json'))).toBeNull();

      const brokenPath = join(dir, 'broken.json');
      await writeFile(brokenPath, '{not valid json', 'utf8');
      expect(await loadOptionalRegistoBiografico(brokenPath)).toBeNull();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('transformRegistoBiograficoRecords', () => {
  it('transforms the two-deputy fixture accurately', () => {
    const records = parseRegistoBiografico(FIXTURE_RAW);
    const result = transformRegistoBiograficoRecords(records, DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T20:00:00.000Z',
    });

    expect(result.matchedCount).toBe(2);
    expect(result.unmatchedCount).toBe(0);
    expect(result.profiles).toHaveLength(2);

    const profileA = result.profiles.find((p) => p.cadastro_id === 90001);
    expect(profileA).toEqual({
      deputy_id: '11111111-1111-4111-8111-111111111111',
      cadastro_id: 90001,
      legislature: 17,
      profession: 'Economista',
      source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=90001',
      synced_at: '2026-12-29T20:00:00.000Z',
    });

    expect(result.positions).toHaveLength(5);
    expect(result.positions.filter((p) => !p.is_former)).toHaveLength(2);
    expect(result.positions.filter((p) => p.is_former)).toHaveLength(3);

    // Year and date range in fixture survive cleanText
    expect(result.positions.find((p) => p.external_id === 70001)?.description).toContain('(2019)');
    expect(result.positions.find((p) => p.external_id === 70002)?.description).toContain(
      '(2015-2019)'
    );

    const deputyAOrgans = result.organs.filter(
      (o) => o.deputy_id === '11111111-1111-4111-8111-111111111111'
    );
    expect(deputyAOrgans.filter((o) => o.organ_type === 'commission')).toHaveLength(3);
    expect(deputyAOrgans.filter((o) => o.organ_type === 'working_group')).toHaveLength(2);
    expect(deputyAOrgans.filter((o) => o.organ_type === 'subcommission')).toHaveLength(1);
    expect(deputyAOrgans.find((o) => o.organ_external_id === 8202)?.roles).toEqual(['Coordenador']);

    const deputyBOrgans = result.organs.filter(
      (o) => o.deputy_id === '22222222-2222-4222-8222-222222222222'
    );
    // XVI entry (orgId 7001) must be excluded
    expect(deputyBOrgans.find((o) => o.organ_external_id === 7001)).toBeUndefined();
    const cdn = deputyBOrgans.find((o) => o.organ_external_id === 8105);
    expect(cdn?.roles).toEqual(['Vice-Presidente']);
    expect(cdn?.membership_type).toBe('Efetivo');
  });

  it('handles single-object fields instead of arrays and null values', () => {
    const record: ParliamentRegistoBiograficoRecord = {
      CadId: '90001',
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
    expect(result.organs).toHaveLength(1);
    expect(result.organs[0]?.roles).toEqual(['CGP']);
  });
});

describe('syncDeputyInterestsWithDb idempotency, departed-deputy cleanup & 80% truncation guard', () => {
  it('enforces the 80% threshold in shouldPruneStaleProfiles', () => {
    expect(shouldPruneStaleProfiles(0, 10)).toBe(false);
    expect(shouldPruneStaleProfiles(5, 0)).toBe(true); // first sync
    expect(shouldPruneStaleProfiles(4, 5)).toBe(true); // 80% exact -> allowed
    expect(shouldPruneStaleProfiles(80, 100)).toBe(true); // 80% -> allowed
    expect(shouldPruneStaleProfiles(79, 100)).toBe(false); // 79% -> skip pruning
    expect(shouldPruneStaleProfiles(3, 5)).toBe(false); // 60% -> skip pruning
  });

  it('prunes departed deputies at >=80% and skips pruning with a warning when a truncated file is <80%', async () => {
    const { store, db } = createMockDb();
    const fiveDeputyMap = new Map<number, string>([
      [90001, '11111111-1111-4111-8111-111111111111'],
      [90002, '22222222-2222-4222-8222-222222222222'],
      [90003, '33333333-3333-4333-8333-333333333333'],
      [90004, '44444444-4444-4444-8444-444444444444'],
      [90005, '55555555-5555-4555-8555-555555555555'],
    ]);

    const makeRecord = (cadId: number): ParliamentRegistoBiograficoRecord => ({
      CadId: cadId,
      CadProfissao: `Profissão ${cadId}`,
      CadCargosFuncoes: [
        { FunId: cadId * 10, FunDes: `Cargo ${cadId}`, FunAntiga: 'N', FunOrdem: 1 },
      ],
      CadActividadeOrgaos: {
        actividadeCom: [
          {
            orgId: 8101,
            orgSigla: 'CEC',
            orgDes: 'Comissão de Educação e Ciência',
            legDes: 'XVII',
            timDes: 'Efetivo',
            cargoDes: null,
          },
        ],
        actividadeGT: null,
        actividadeSCom: null,
      },
    });

    const fiveRecords = [90001, 90002, 90003, 90004, 90005].map(makeRecord);

    // Run 1: seed 5 deputies
    const first = await syncDeputyInterestsWithDb(db, fiveRecords, fiveDeputyMap, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T10:00:00.000Z',
    });
    expect(first.failed).toBe(0);
    expect(first.pruned).toBe(true);
    expect(store.get('deputy_declared_profiles')?.size).toBe(5);
    expect(store.get('deputy_declared_positions')?.size).toBe(5);
    expect(store.get('deputy_parliamentary_organs')?.size).toBe(5);

    // Run 2: identical input stays idempotent
    const second = await syncDeputyInterestsWithDb(db, fiveRecords, fiveDeputyMap, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T11:00:00.000Z',
    });
    expect(second.failed).toBe(0);
    expect(second.pruned).toBe(true);
    expect(store.get('deputy_declared_profiles')?.size).toBe(5);

    // Run 3: 1 deputy leaves (4 of 5 = 80%) -> departed deputy deleted across all 3 tables
    const fourRecords = fiveRecords.slice(0, 4);
    const third = await syncDeputyInterestsWithDb(db, fourRecords, fiveDeputyMap, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T12:00:00.000Z',
    });
    expect(third.failed).toBe(0);
    expect(third.pruned).toBe(true);
    expect(store.get('deputy_declared_profiles')?.size).toBe(4);
    expect(store.get('deputy_declared_positions')?.size).toBe(4);
    expect(store.get('deputy_parliamentary_organs')?.size).toBe(4);
    for (const table of store.values()) {
      for (const row of table.values()) {
        expect(row.deputy_id).not.toBe('55555555-5555-4555-8555-555555555555');
      }
    }

    // Run 4: truncated file (2 of 4 = 50% < 80%) -> skips pruning and logs warning; all 4 remain
    const warnMessages: string[] = [];
    const origWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      warnMessages.push(args.map(String).join(' '));
    };
    try {
      const truncated = fourRecords.slice(0, 2);
      const fourth = await syncDeputyInterestsWithDb(db, truncated, fiveDeputyMap, {
        legislature: 17,
        legislatureRoman: 'XVII',
        syncedAt: '2026-12-29T13:00:00.000Z',
      });
      expect(fourth.failed).toBe(0);
      expect(fourth.pruned).toBe(false);
      expect(store.get('deputy_declared_profiles')?.size).toBe(4);
      expect(store.get('deputy_declared_positions')?.size).toBe(4);
      expect(store.get('deputy_parliamentary_organs')?.size).toBe(4);
      expect(warnMessages.some((m) => m.includes('80%'))).toBe(true);
    } finally {
      console.warn = origWarn;
    }

    // Run 5: empty file MUST NOT delete existing rows
    const fifth = await syncDeputyInterestsWithDb(db, [], fiveDeputyMap, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T14:00:00.000Z',
    });
    expect(fifth.pruned).toBe(false);
    expect(store.get('deputy_declared_profiles')?.size).toBe(4);

    // Run 6: if any upsert fails, stale rows are NOT pruned
    const failing = createMockDb({ failTable: 'deputy_declared_positions' });
    for (const [tbl, map] of store.entries()) {
      for (const [k, v] of map.entries()) {
        failing.store.get(tbl)?.set(k, v);
      }
    }
    const sixth = await syncDeputyInterestsWithDb(
      failing.db,
      fourRecords.slice(0, 4),
      fiveDeputyMap,
      {
        legislature: 17,
        legislatureRoman: 'XVII',
        syncedAt: '2026-12-29T15:00:00.000Z',
      }
    );
    expect(sixth.failed).toBeGreaterThan(0);
    expect(sixth.pruned).toBe(false);
    expect(failing.store.get('deputy_declared_profiles')?.size).toBe(4);
  });
});
