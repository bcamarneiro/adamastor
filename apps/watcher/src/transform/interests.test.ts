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

function createMockDb(options?: { failTable?: string }) {
  const store = new Map<string, Map<string, Record<string, unknown>>>([
    ['deputy_declared_profiles', new Map()],
    ['deputy_declared_positions', new Map()],
    ['deputy_parliamentary_organs', new Map()],
  ]);

  const db: InterestsDbClient = {
    from(table: string) {
      return {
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

describe('syncDeputyInterestsWithDb idempotency & departed-deputy cleanup', () => {
  it('deletes rows in all three tables when a deputy leaves the file, and never deletes on empty or failed runs', async () => {
    const { store, db } = createMockDb();
    const records = parseRegistoBiografico(FIXTURE_RAW);

    // Run 1: both deputies present
    const first = await syncDeputyInterestsWithDb(db, records, DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T10:00:00.000Z',
    });
    expect(first.failed).toBe(0);
    expect(store.get('deputy_declared_profiles')?.size).toBe(2);
    expect(store.get('deputy_declared_positions')?.size).toBe(5);
    expect(store.get('deputy_parliamentary_organs')?.size).toBe(10);

    // Run 2: identical input stays idempotent
    const second = await syncDeputyInterestsWithDb(db, records, DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T11:00:00.000Z',
    });
    expect(second.failed).toBe(0);
    expect(store.get('deputy_declared_profiles')?.size).toBe(2);
    expect(store.get('deputy_declared_positions')?.size).toBe(5);
    expect(store.get('deputy_parliamentary_organs')?.size).toBe(10);

    // Run 3: second deputy leaves the published file -> all rows for deputy B deleted across all 3 tables
    const onlyFirstDeputy = [records[0] as ParliamentRegistoBiograficoRecord];
    const third = await syncDeputyInterestsWithDb(db, onlyFirstDeputy, DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T12:00:00.000Z',
    });
    expect(third.failed).toBe(0);
    expect(store.get('deputy_declared_profiles')?.size).toBe(1);
    expect(store.get('deputy_declared_positions')?.size).toBe(2);
    expect(store.get('deputy_parliamentary_organs')?.size).toBe(6);
    for (const table of store.values()) {
      for (const row of table.values()) {
        expect(row.deputy_id).toBe('11111111-1111-4111-8111-111111111111');
      }
    }

    // Run 4: empty file MUST NOT delete existing rows
    const fourth = await syncDeputyInterestsWithDb(db, [], DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T13:00:00.000Z',
    });
    expect(fourth.matchedDeputies).toBe(0);
    expect(store.get('deputy_declared_profiles')?.size).toBe(1);
    expect(store.get('deputy_declared_positions')?.size).toBe(2);
    expect(store.get('deputy_parliamentary_organs')?.size).toBe(6);

    // Run 5: if any upsert fails, stale rows are NOT pruned
    const failing = createMockDb({ failTable: 'deputy_declared_positions' });
    // Seed both deputies first via working db
    await syncDeputyInterestsWithDb(db, records, DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T14:00:00.000Z',
    });
    for (const [tbl, map] of store.entries()) {
      for (const [k, v] of map.entries()) {
        failing.store.get(tbl)?.set(k, v);
      }
    }
    const fifth = await syncDeputyInterestsWithDb(failing.db, onlyFirstDeputy, DEPUTY_MAP, {
      legislature: 17,
      legislatureRoman: 'XVII',
      syncedAt: '2026-12-29T15:00:00.000Z',
    });
    expect(fifth.failed).toBeGreaterThan(0);
    // Deputy B must remain untouched because run failed
    expect(failing.store.get('deputy_declared_profiles')?.size).toBe(2);
  });
});
