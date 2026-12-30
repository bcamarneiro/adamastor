import { describe, expect, it } from 'bun:test';
import {
  type DeputiesDbClient,
  type ExistingDeputyRow,
  transformDeputiesWithDb,
} from './transform-core.js';
import type { ParliamentDeputado } from './types.js';

function makeDeputy(overrides: Partial<ParliamentDeputado> = {}): ParliamentDeputado {
  return {
    DepId: 16848,
    DepCadId: 4405,
    DepNomeCompleto: 'Exemplo Completo',
    DepNomeParlamentar: 'Exemplo Curto',
    DepCPId: 11,
    DepCPDes: 'Lisboa',
    DepGP: [{ gpId: 1, gpSigla: 'PS', gpDtInicio: '2025-06-03', gpDtFim: null }],
    DepSituacao: [{ sioDes: 'Efetivo', sioDtInicio: '2025-06-03', sioDtFim: null }],
    DepCargo: null,
    LegDes: 'XVII',
    ...overrides,
  };
}

function createMockDeputiesDb(
  existingRows: ExistingDeputyRow[] = [],
  options: { failExistingQuery?: boolean } = {}
) {
  const byExternalId = new Map(existingRows.map((row) => [row.external_id, row]));
  const inBatches: string[][] = [];
  const upserted: Record<string, unknown>[] = [];
  let seq = 0;

  const db: DeputiesDbClient = {
    from() {
      return {
        select() {
          return {
            in(_col: string, values: string[]) {
              inBatches.push(values);
              if (options.failExistingQuery) {
                return Promise.resolve({
                  data: null,
                  error: { message: 'Request-URI Too Large' },
                });
              }
              const data = values
                .map((id) => byExternalId.get(id))
                .filter((row): row is ExistingDeputyRow => Boolean(row));
              return Promise.resolve({ data, error: null });
            },
          };
        },
        upsert(record: Record<string, unknown>) {
          upserted.push(record);
          seq++;
          return {
            select() {
              return {
                single() {
                  return Promise.resolve({
                    data: { id: `uuid-${seq}`, external_id: String(record.external_id) },
                    error: null,
                  });
                },
              };
            },
          };
        },
      };
    },
  };

  return { db, inBatches, upserted };
}

describe('transformDeputiesWithDb', () => {
  const partyMap = new Map([['PS', 'party-ps']]);
  const districtMap = new Map([[11, 'district-lisboa']]);

  it('populates biography_id from DepCadId and builds fallback photo_url with biography_id (never external_id)', async () => {
    const { db, upserted } = createMockDeputiesDb();

    const maps = await transformDeputiesWithDb(
      db,
      [makeDeputy({ DepId: 16848, DepCadId: 4405 })],
      partyMap,
      districtMap,
      { recordPipelineStep: false, showProgress: false }
    );

    expect(upserted).toHaveLength(1);
    expect(upserted[0]?.external_id).toBe('16848');
    expect(upserted[0]?.biography_id).toBe(4405);
    expect(upserted[0]?.photo_url).toBe(
      'https://app.parlamento.pt/webutils/getimage.aspx?id=4405&type=deputado'
    );
    expect(upserted[0]?.photo_url).not.toContain('id=16848');
    expect(maps.byDepId.get(16848)).toBe('uuid-1');
    expect(maps.byCadastroId.get(4405)).toBe('uuid-1');
  });

  it('never overwrites an existing stored Supabase photo URL with a parlamento.pt URL', async () => {
    const storedUrl =
      'https://example.supabase.co/storage/v1/object/public/deputy-photos/16848.webp';
    const { db, upserted } = createMockDeputiesDb([
      { external_id: '16848', photo_url: storedUrl, biography_id: null },
    ]);

    await transformDeputiesWithDb(
      db,
      [makeDeputy({ DepId: 16848, DepCadId: 4405 })],
      partyMap,
      districtMap,
      { recordPipelineStep: false, showProgress: false }
    );

    expect(upserted).toHaveLength(1);
    expect(upserted[0]?.biography_id).toBe(4405);
    expect(upserted[0]?.photo_url).toBe(storedUrl);
  });

  it('replaces a legacy external_id parlamento.pt URL with the biography_id URL', async () => {
    const legacyUrl = 'https://app.parlamento.pt/webutils/getimage.aspx?id=16848&type=deputado';
    const { db, upserted } = createMockDeputiesDb([
      { external_id: '16848', photo_url: legacyUrl, biography_id: null },
    ]);

    await transformDeputiesWithDb(
      db,
      [makeDeputy({ DepId: 16848, DepCadId: 4405 })],
      partyMap,
      districtMap,
      { recordPipelineStep: false, showProgress: false }
    );

    expect(upserted).toHaveLength(1);
    expect(upserted[0]?.photo_url).toBe(
      'https://app.parlamento.pt/webutils/getimage.aspx?id=4405&type=deputado'
    );
  });

  it('leaves biography_id and photo_url null when DepCadId is missing and no stored photo exists', async () => {
    const { db, upserted } = createMockDeputiesDb();
    const withoutCadId = makeDeputy({ DepId: 16848, DepCadId: 0 });

    await transformDeputiesWithDb(db, [withoutCadId], partyMap, districtMap, {
      recordPipelineStep: false,
      showProgress: false,
    });

    expect(upserted).toHaveLength(1);
    expect(upserted[0]?.biography_id).toBeNull();
    expect(upserted[0]?.photo_url).toBeNull();
  });

  it('batches existing deputy lookups and fails safely instead of overwriting stored photos on query error', async () => {
    const deputies = [
      makeDeputy({ DepId: 1001, DepCadId: 501 }),
      makeDeputy({ DepId: 1002, DepCadId: 502 }),
      makeDeputy({ DepId: 1003, DepCadId: 503 }),
    ];

    const { db, inBatches } = createMockDeputiesDb();
    await transformDeputiesWithDb(db, deputies, partyMap, districtMap, {
      batchSize: 2,
      recordPipelineStep: false,
      showProgress: false,
    });
    expect(inBatches).toEqual([['1001', '1002'], ['1003']]);

    const failing = createMockDeputiesDb([], { failExistingQuery: true });
    await expect(
      transformDeputiesWithDb(failing.db, deputies, partyMap, districtMap, {
        recordPipelineStep: false,
        showProgress: false,
      })
    ).rejects.toThrow('Failed to fetch existing deputies before upsert');
    expect(failing.upserted).toHaveLength(0);
  });
});
