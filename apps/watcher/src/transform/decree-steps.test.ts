import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type DecreeStepsDbClient, transformDecreeSteps } from './decree-steps.js';
import {
  courtRulingInNote,
  type DbDecreeProcess,
  type DecreeSourceInitiative,
  decreeNumbersInNote,
  deriveDecreeProcesses,
} from './decree-steps-helpers.js';
import type { ParliamentDiploma } from './diplomas-helpers.js';

// Cut from the real IniciativasXVII_json.txt and DiplomasXVII_json.txt of
// 2026-12-30: only the event and decree fields this transform reads.
const fixture = JSON.parse(
  readFileSync(join(import.meta.dir, '__fixtures__', 'decree-steps.sample.json'), 'utf8')
) as { iniciativas: DecreeSourceInitiative[]; diplomas: ParliamentDiploma[] };

const { decrees, unassigned } = deriveDecreeProcesses(fixture.iniciativas, fixture.diplomas, 17);
const byNumber = (number: string): DbDecreeProcess => {
  const row = decrees.find((decree) => decree.decree_number === number);
  if (!row) throw new Error(`decree ${number} not derived`);
  return row;
};
const phases = (row: DbDecreeProcess) => row.steps.map((step) => `${step.date} ${step.phase}`);

/** The same real initiative as the file would have shown it on an earlier day. */
function asOf(initiativeId: string, date: string): DecreeSourceInitiative[] {
  return fixture.iniciativas
    .filter((ini) => String(ini.IniId) === initiativeId)
    .map((ini) => ({
      ...ini,
      IniEventos: (Array.isArray(ini.IniEventos) ? ini.IniEventos : []).filter(
        (event) => (event.DataFase ?? '') <= date
      ),
    }));
}

describe('notes of an event', () => {
  it('reads the decree numbers an event names', () => {
    expect(decreeNumbersInNote('Decreto n.º 17/XVII')).toEqual(['17']);
    expect(decreeNumbersInNote('Decreto 70/XVII')).toEqual(['70']);
    expect(
      decreeNumbersInNote(
        'Reapreciação do Decreto da Assembleia da República n.º 17/XVII - "A" e do Decreto da\nAssembleia da República n.º 18/XVII - "B"'
      )
    ).toEqual(['17', '18']);
    expect(decreeNumbersInNote('Acórdão do Tribunal Constitucional n.º 785/2025')).toEqual([]);
    expect(decreeNumbersInNote(null)).toEqual([]);
  });

  it('reads a Constitutional Court ruling only when the event names one', () => {
    expect(
      courtRulingInNote('Decreto n.º 17/XVII - Acórdão do Tribunal Constitucional n.º 1133/2025')
    ).toBe('Acórdão do Tribunal Constitucional n.º 1133/2025');
    expect(courtRulingInNote('Decreto n.º 49/XVII')).toBeNull();
    expect(courtRulingInNote(null)).toBeNull();
  });
});

describe('deriveDecreeProcesses on real records', () => {
  it('assigns every step of the fixture to a decree', () => {
    expect(unassigned).toEqual([]);
    // 8 initiatives, two of them discussed jointly, give 13 decrees.
    expect(decrees).toHaveLength(13);
  });

  it('promulgated at once: sent, promulgated, countersigned, published as law', () => {
    const decree = byNumber('13');
    expect(decree.initiative_external_ids).toEqual(['315506']);
    // The file dates the sending and the promulgation before the decree's own
    // publication; with one decree in the initiative they are still its steps.
    expect(phases(decree)).toEqual([
      '2025-10-17 Envio para promulgação',
      '2025-10-17 Promulgação',
      '2025-10-20 Decreto (Publicação)',
      '2025-10-22 Referenda',
      '2025-10-27 Lei (Publicação DR)',
    ]);
    expect(decree.law_external_id).toBe('105149');
    expect(decree.related_diploma_external_ids).toEqual(['105124', '105149']);
    expect(decree).toMatchObject({
      is_vetoed: false,
      is_promulgated: true,
      is_awaiting_promulgation: false,
      is_confirmed_after_veto: false,
    });
  });

  it('vetoed, changed and promulgated as a second version (jointly discussed initiatives)', () => {
    const first = byNumber('6');
    const second = byNumber('11');

    expect(first.initiative_external_ids).toEqual(['315162', '315209']);
    expect(first.version).toBe(1);
    expect(first.next_decree_key).toBe(second.decree_key);
    expect(phases(first)).toEqual([
      '2025-07-17 Decreto (Publicação)',
      '2025-07-17 Envio para promulgação',
      '2025-08-12 Veto (Receção)',
      '2025-08-27 Veto (Leitura)',
      '2025-08-27 Veto (Publicação)',
      '2025-09-30 Reapreciação do decreto',
      '2025-09-30 Votação novo decreto',
    ]);
    expect(first.steps.find((step) => step.kind === 'veto_received')?.court_ruling).toBe(
      'Acórdão do Tribunal Constitucional n.º 785/2025'
    );
    expect(first.steps.find((step) => step.kind === 'new_decree_voted')?.vote_result).toBe(
      'Aprovado'
    );
    expect(first).toMatchObject({ is_vetoed: true, is_promulgated: false });

    expect(second.version).toBe(2);
    expect(second.previous_decree_key).toBe(first.decree_key);
    expect(phases(second)).toEqual([
      '2025-10-02 Decreto (2ª versão) (Publicação)',
      '2025-10-08 Envio para promulgação (2ª versão)',
      '2025-10-16 Promulgação (2ª versão)',
      '2025-10-16 Referenda (2ª versão)',
      '2025-10-22 Lei (Publicação DR)',
    ]);
    expect(second).toMatchObject({ is_vetoed: false, is_promulgated: true });
    // Either version, or the law, finds the whole chain.
    expect(first.related_diploma_external_ids).toEqual(['105048', '105084', '105136']);
    expect(second.related_diploma_external_ids).toEqual(['105048', '105084', '105136']);
  });

  it('keeps the outcomes of two decrees of one initiative apart', () => {
    const d17 = byNumber('17');
    const d18 = byNumber('18');
    const d48 = byNumber('48');
    const d49 = byNumber('49');

    for (const decree of [d17, d18, d48, d49]) {
      expect(decree.initiative_external_ids).toEqual(['315160']);
    }
    // New versions are paired with the decree of the same title.
    expect(d17.next_decree_key).toBe(d48.decree_key);
    expect(d18.next_decree_key).toBe(d49.decree_key);
    expect(d17.title).toBe(d48.title);

    expect(d17.steps.find((s) => s.kind === 'veto_received')?.court_ruling).toBe(
      'Acórdão do Tribunal Constitucional n.º 1133/2025'
    );
    expect(d18.steps.find((s) => s.kind === 'veto_received')?.court_ruling).toBe(
      'Acórdão do Tribunal Constitucional n.º 1134/2025'
    );

    // Decree 48 was promulgated and published; the unlabelled "Lei (Publicação
    // DR)" can only belong to it, because decree 49 had been vetoed.
    expect(d48).toMatchObject({
      is_promulgated: true,
      is_vetoed: false,
      law_external_id: '135585',
    });
    expect(phases(d48).at(-1)).toBe('2026-05-18 Lei (Publicação DR)');

    // Decree 49 was vetoed; the file names no ruling for that veto.
    expect(d49).toMatchObject({ is_promulgated: false, is_vetoed: true, law_external_id: null });
    expect(d49.steps.find((s) => s.kind === 'veto_received')?.court_ruling).toBeNull();
  });

  it('a confirmation vote that was rejected does not count as confirmed', () => {
    const d49 = byNumber('49');
    const vote = d49.steps.find((step) => step.kind === 'confirmation_voted');
    expect(vote).toMatchObject({
      phase: 'Confirmação do decreto',
      date: '2026-07-03',
      vote_result: 'Rejeitado',
    });
    expect(d49.is_confirmed_after_veto).toBe(false);
  });

  it('vetoed then confirmed: counted only when the confirmation vote was approved', () => {
    // No decree was confirmed in the real file, so this changes one field of
    // the real record: the result of the confirmation vote.
    const changed = fixture.iniciativas
      .filter((ini) => String(ini.IniId) === '315160')
      .map((ini) => ({
        ...ini,
        IniEventos: (Array.isArray(ini.IniEventos) ? ini.IniEventos : []).map((event) =>
          event.CodigoFase === '512' ? { ...event, Votacao: [{ resultado: 'Aprovado' }] } : event
        ),
      }));
    const confirmed = deriveDecreeProcesses(changed, fixture.diplomas, 17).decrees.find(
      (decree) => decree.decree_number === '49'
    );
    expect(confirmed).toMatchObject({ is_vetoed: true, is_confirmed_after_veto: true });

    // Without a recorded vote the outcome is unknown, not assumed.
    const noVote = changed.map((ini) => ({
      ...ini,
      IniEventos: ini.IniEventos.map((event) =>
        event.CodigoFase === '512' ? { ...event, Votacao: null } : event
      ),
    }));
    const unknown = deriveDecreeProcesses(noVote, fixture.diplomas, 17).decrees.find(
      (decree) => decree.decree_number === '49'
    );
    expect(unknown?.steps.find((s) => s.kind === 'confirmation_voted')?.vote_result).toBeNull();
    expect(unknown?.is_confirmed_after_veto).toBe(false);
  });

  it('vetoed and not yet re-examined', () => {
    // Decree 70 as the file stood on 2026-07-01: veto received, read and
    // published, re-examination not yet held.
    const { decrees: early, unassigned: earlyUnassigned } = deriveDecreeProcesses(
      asOf('315680', '2026-07-01'),
      fixture.diplomas,
      17
    );
    expect(earlyUnassigned).toEqual([]);
    expect(early).toHaveLength(1);
    const decree = early[0] as DbDecreeProcess;
    expect(decree.decree_number).toBe('70');
    expect(phases(decree)).toEqual([
      '2026-05-15 Decreto (Publicação)',
      '2026-05-21 Envio para promulgação',
      '2026-06-11 Veto (Receção)',
      '2026-06-11 Veto (Leitura)',
      '2026-06-15 Veto (Publicação)',
    ]);
    expect(decree.steps.some((step) => step.kind === 'reexamined')).toBe(false);
    expect(decree.steps.find((s) => s.kind === 'veto_received')?.court_ruling).toBeNull();
    expect(decree).toMatchObject({
      is_vetoed: true,
      is_promulgated: false,
      is_awaiting_promulgation: false,
      is_confirmed_after_veto: false,
      next_decree_key: null,
    });
  });

  it('a second version sent with the plain phase names is still the second version', () => {
    const first = byNumber('70');
    const second = byNumber('110');
    expect(first.next_decree_key).toBe(second.decree_key);
    expect(phases(second)).toEqual([
      '2026-09-25 Decreto (2ª versão) (Publicação)',
      '2026-10-01 Envio para promulgação',
      '2026-10-09 Promulgação',
      '2026-10-13 Referenda',
      '2026-10-19 Lei (Publicação DR)',
    ]);
    expect(first.steps.some((step) => step.kind === 'promulgated')).toBe(false);
  });

  it('sent and still waiting', () => {
    const decree = byNumber('122');
    expect(phases(decree)).toEqual([
      '2026-12-04 Decreto (Publicação)',
      '2026-12-11 Envio para promulgação',
    ]);
    expect(decree).toMatchObject({
      is_awaiting_promulgation: true,
      is_promulgated: false,
      is_vetoed: false,
      law_external_id: null,
    });
  });

  it('keeps a decree the file does not identify, without number or title', () => {
    const unidentified = decrees.filter((decree) => decree.decree_external_id === null);
    expect(unidentified).toHaveLength(1);
    expect(unidentified[0]).toMatchObject({
      decree_key: 'evento-1755369',
      decree_number: null,
      title: null,
      initiative_external_ids: ['357056'],
      related_diploma_external_ids: [],
      is_awaiting_promulgation: true,
    });
  });

  it('two unlabelled decrees of one initiative, one after the other', () => {
    const first = byNumber('78');
    const second = byNumber('119');
    expect(first.initiative_external_ids).toEqual(['356278']);
    expect(second.initiative_external_ids).toEqual(['356278']);
    expect(first.next_decree_key).toBeNull();
    expect(phases(first)).toEqual([
      '2026-06-25 Decreto (Publicação)',
      '2026-07-01 Envio para promulgação',
      '2026-07-14 Promulgação',
      '2026-07-16 Referenda',
      '2026-07-23 Lei (Publicação DR)',
    ]);
    // The file has no promulgation event for the second decree: the step is
    // absent, not invented, and the decree is not "awaiting" once it is law.
    expect(phases(second)).toEqual([
      '2026-11-05 Decreto (Publicação)',
      '2026-11-12 Envio para promulgação',
      '2026-11-23 Lei (Publicação DR)',
    ]);
    expect(second).toMatchObject({ is_promulgated: false, is_awaiting_promulgation: false });
    expect(first.law_external_id).toBe('135837');
    expect(second.law_external_id).toBe('136062');
  });

  it('leaves a step unassigned when the file cannot say which decree it belongs to', () => {
    // Two decrees published on the same day and an unlabelled sending.
    const ambiguous: DecreeSourceInitiative[] = [
      {
        IniId: '1',
        IniLeg: 'XVII',
        IniEventos: [
          {
            OevId: '1',
            CodigoFase: '350',
            Fase: 'Decreto (Publicação)',
            DataFase: '2026-01-05',
            TextosAprovados: '105163',
          },
          {
            OevId: '2',
            CodigoFase: '350',
            Fase: 'Decreto (Publicação)',
            DataFase: '2026-01-05',
            TextosAprovados: '105164',
          },
          { OevId: '3', CodigoFase: '370', Fase: 'Envio para promulgação', DataFase: '2026-01-10' },
          { OevId: '4', CodigoFase: '380', Fase: 'Promulgação', DataFase: null },
        ],
      },
    ];
    const result = deriveDecreeProcesses(ambiguous, fixture.diplomas, 17);
    expect(result.decrees.map((decree) => decree.steps.length)).toEqual([1, 1]);
    expect(result.unassigned.map((event) => `${event.code} ${event.reason}`)).toEqual([
      '380 event has no valid date',
      '370 the file does not say which decree this step belongs to',
    ]);
  });

  it('accepts a single event object and ignores initiatives without decrees', () => {
    const result = deriveDecreeProcesses(
      [
        { IniId: '2', IniEventos: null },
        {
          IniId: '3',
          IniLeg: 'XVII',
          IniEventos: {
            OevId: '9',
            CodigoFase: '350',
            Fase: 'Decreto (Publicação)',
            DataFase: '2026-02-01',
            TextosAprovados: '999999',
          },
        },
      ],
      [],
      17
    );
    expect(result.decrees).toHaveLength(1);
    expect(result.decrees[0]).toMatchObject({
      decree_key: '999999',
      decree_external_id: '999999',
      decree_number: null,
      legislature: 17,
    });
  });
});

/** In-memory Supabase mock of the `decree_processes` table. */
function createMockDb(failUpsert = false) {
  const rows = new Map<string, Record<string, unknown>>();
  const db: DecreeStepsDbClient = {
    from(table: string) {
      if (table !== 'decree_processes') throw new Error(`unexpected table ${table}`);
      return {
        upsert(batch: Array<Record<string, unknown>>, options: { onConflict: string }) {
          if (options.onConflict !== 'decree_key') throw new Error('wrong conflict target');
          if (failUpsert) return Promise.resolve({ error: { message: 'boom' } });
          for (const row of batch) rows.set(String(row.decree_key), row);
          return Promise.resolve({ error: null });
        },
        select() {
          return {
            eq(_column: string, legislature: number) {
              return Promise.resolve({
                data: [...rows.values()].filter((row) => row.legislature === legislature),
                error: null,
              });
            },
          };
        },
        delete() {
          return {
            in(_column: string, keys: string[]) {
              for (const key of keys) rows.delete(key);
              return Promise.resolve({ error: null });
            },
          };
        },
      };
    },
  };
  return { db, rows };
}

describe('transformDecreeSteps', () => {
  it('is idempotent: a second run stores the same rows', async () => {
    const { db, rows } = createMockDb();
    const first = await transformDecreeSteps(fixture.iniciativas, fixture.diplomas, 17, db);
    expect(first).toMatchObject({ totalDecrees: 13, upserted: 13, deleted: 0, failedBatches: 0 });
    const keys = [...rows.keys()].sort();

    const second = await transformDecreeSteps(fixture.iniciativas, fixture.diplomas, 17, db);
    expect(second).toMatchObject({ totalDecrees: 13, upserted: 13, deleted: 0, failedBatches: 0 });
    expect([...rows.keys()].sort()).toEqual(keys);
  });

  it('removes a row the file no longer produces', async () => {
    const { db, rows } = createMockDb();
    rows.set('evento-old', { decree_key: 'evento-old', legislature: 17 });
    rows.set('other-legislature', { decree_key: 'other-legislature', legislature: 16 });

    const result = await transformDecreeSteps(fixture.iniciativas, fixture.diplomas, 17, db);
    expect(result.deleted).toBe(1);
    expect(rows.has('evento-old')).toBe(false);
    expect(rows.has('other-legislature')).toBe(true);
  });

  it('deletes nothing when the source is empty or an upsert failed', async () => {
    const empty = createMockDb();
    empty.rows.set('105163', { decree_key: '105163', legislature: 17 });
    const emptyResult = await transformDecreeSteps([], fixture.diplomas, 17, empty.db);
    expect(emptyResult).toMatchObject({ totalDecrees: 0, deleted: 0 });
    expect(empty.rows.has('105163')).toBe(true);

    const failing = createMockDb(true);
    failing.rows.set('evento-old', { decree_key: 'evento-old', legislature: 17 });
    const failed = await transformDecreeSteps(
      fixture.iniciativas,
      fixture.diplomas,
      17,
      failing.db
    );
    expect(failed.failedBatches).toBe(1);
    expect(failed.deleted).toBe(0);
    expect(failing.rows.has('evento-old')).toBe(true);
  });
});
