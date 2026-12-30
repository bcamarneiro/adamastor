import { describe, expect, it } from 'bun:test';
import { classifyQuestionAddressee } from 'shared';
import fixture from './questions.fixture.json';
import {
  normalizeParliamentUrl,
  parseGovernmentQuestions,
  parseJsonWithBom,
  toArray,
  type UpsertTableClient,
  upsertGovernmentQuestions,
} from './questions-helpers.js';

const AS_OF = '2026-12-29';

describe('questions-helpers', () => {
  it('strips UTF-8 BOM before parsing JSON', () => {
    const withBom = `\uFEFF${JSON.stringify([{ Id: '1', Tipo: 'Pergunta' }])}`;
    const parsed = parseJsonWithBom<Array<{ Id: string; Tipo: string }>>(withBom);
    expect(parsed).toEqual([{ Id: '1', Tipo: 'Pergunta' }]);
  });

  it('normalizes single objects, arrays, and nulls via toArray', () => {
    expect(toArray(null)).toEqual([]);
    expect(toArray(undefined)).toEqual([]);
    expect(toArray({ nome: 'Ana' })).toEqual([{ nome: 'Ana' }]);
    expect(toArray([{ nome: 'Ana' }, { nome: 'João' }])).toEqual([
      { nome: 'Ana' },
      { nome: 'João' },
    ]);
  });

  it('upgrades http://app.parlamento.pt URLs to https and drops blanks', () => {
    expect(normalizeParliamentUrl('')).toBeNull();
    expect(normalizeParliamentUrl(null)).toBeNull();
    expect(normalizeParliamentUrl('http://app.parlamento.pt/webutils/docs/doc.pdf?a=1')).toBe(
      'https://app.parlamento.pt/webutils/docs/doc.pdf?a=1'
    );
  });

  it('parses the real-shape fixture covering all edge cases', () => {
    // Map a subset of cadastro IDs from the fixture to verify both linked and unlinked authors.
    const deputyMap = new Map<number, string>([
      [8246, 'dep-uuid-1'],
      [7343, 'dep-uuid-2'],
    ]);

    const parsed = parseGovernmentQuestions(fixture, deputyMap, AS_OF);

    // 12 records in fixture: 1 Requerimento (231215) skipped, 11 Perguntas parsed.
    expect(parsed.skippedNonPerguntas).toBe(1);
    expect(parsed.questions).toHaveLength(11);
    expect(parsed.questions.every((q) => q.question_type === 'Pergunta')).toBe(true);
    expect(parsed.questions.find((q) => q.external_id === '231215')).toBeUndefined();

    // Official URL & https document URL normalization
    const answeredWithPdf = parsed.questions.find((q) => q.external_id === '188190');
    expect(answeredWithPdf?.official_url).toBe(
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=188190'
    );
    expect(answeredWithPdf?.document_url?.startsWith('https://app.parlamento.pt/')).toBe(true);

    const answeredAddressee = parsed.addressees.find((a) => a.external_question_id === '188190');
    expect(answeredAddressee?.answered_at).toBeTruthy();
    expect(answeredAddressee?.answer_url?.startsWith('https://app.parlamento.pt/')).toBe(true);

    // Extended deadline (30 days, 45 days, and null prazoProrrogacao)
    const ext30 = parsed.addressees.find((a) => a.external_question_id === '187932');
    expect(ext30?.is_extended).toBe(true);
    expect(ext30?.extended_at).toBe('2025-07-29');
    expect(ext30?.extension_days).toBe(30);

    const ext45 = parsed.addressees.find((a) => a.external_question_id === '231279');
    expect(ext45?.is_extended).toBe(true);
    expect(ext45?.extended_at).toBe('2026-09-30');
    expect(ext45?.extension_days).toBe(45);
    expect(ext45?.answered_at).toBeNull();

    const extNullDays = parsed.addressees.find((a) => a.external_question_id === '188640');
    expect(extNullDays?.is_extended).toBe(true);
    expect(extNullDays?.extension_days).toBeNull();

    // Withdrawn (retirado = "S", even with a response date present)
    const withdrawn = parsed.addressees.find((a) => a.external_question_id === '187852');
    expect(withdrawn?.is_withdrawn).toBe(true);
    expect(withdrawn?.answered_at).toBe('2025-12-03');

    // Returned (devolvido = "S")
    const returned = parsed.addressees.find((a) => a.external_question_id === '210207');
    expect(returned?.is_returned).toBe(true);

    // Several addressees: 209282 has 2 addressees (second has dataEnvio = null); 231888 has 4 (two with entity_name = null)
    const multi209282 = parsed.addressees.filter((a) => a.external_question_id === '209282');
    expect(multi209282).toHaveLength(2);
    expect(multi209282[0]?.addressee_index).toBe(0);
    expect(multi209282[0]?.sent_at).toBe('2026-03-23');
    expect(multi209282[1]?.addressee_index).toBe(1);
    expect(multi209282[1]?.sent_at).toBeNull();

    const multi231888 = parsed.addressees.filter((a) => a.external_question_id === '231888');
    expect(multi231888).toHaveLength(4);
    expect(multi231888.filter((a) => a.entity_name === null)).toHaveLength(2);

    // Several authors: 209282 has 4 authors in fixture, 2 mapped to deputy_id and 2 unmapped (null)
    const authors209282 = parsed.authors.filter((a) => a.external_question_id === '209282');
    expect(authors209282).toHaveLength(4);
    expect(authors209282.map((a) => a.author_order)).toEqual([0, 1, 2, 3]);
    expect(authors209282.filter((a) => a.deputy_id !== null)).toHaveLength(2);
    expect(authors209282.filter((a) => a.deputy_id === null)).toHaveLength(2);

    // No answer: one recent within deadline (232289), one overdue (187946)
    const recent = parsed.addressees.find((a) => a.external_question_id === '232289');
    expect(recent?.answered_at).toBeNull();
    expect(
      classifyQuestionAddressee(
        {
          questionId: '232289',
          entityName: recent?.entity_name ?? null,
          sentAt: recent?.sent_at ?? null,
          isExtended: Boolean(recent?.is_extended),
          extendedAt: recent?.extended_at ?? null,
          extensionDays: recent?.extension_days ?? null,
          answeredAt: recent?.answered_at ?? null,
          isWithdrawn: Boolean(recent?.is_withdrawn),
          isReturned: Boolean(recent?.is_returned),
        },
        AS_OF
      ).status
    ).toBe('awaiting');

    const overdue = parsed.addressees.find((a) => a.external_question_id === '187946');
    expect(overdue?.answered_at).toBeNull();
    expect(
      classifyQuestionAddressee(
        {
          questionId: '187946',
          entityName: overdue?.entity_name ?? null,
          sentAt: overdue?.sent_at ?? null,
          isExtended: Boolean(overdue?.is_extended),
          extendedAt: overdue?.extended_at ?? null,
          extensionDays: overdue?.extension_days ?? null,
          answeredAt: overdue?.answered_at ?? null,
          isWithdrawn: Boolean(overdue?.is_withdrawn),
          isReturned: Boolean(overdue?.is_returned),
        },
        AS_OF
      ).status
    ).toBe('overdue');

    // Summary totals reconcile exclusions (1 withdrawn, 1 returned, 1 unsent)
    expect(parsed.summary.totals.excludedWithdrawn).toBe(1);
    expect(parsed.summary.totals.excludedReturned).toBe(1);
    expect(parsed.summary.totals.excludedUnsent).toBe(1);
    expect(parsed.summary.totals.sent).toBe(
      parsed.summary.totals.answered +
        parsed.summary.totals.awaiting +
        parsed.summary.totals.overdue
    );
    expect(parsed.summary.unattributedEntityCount).toBe(2);
  });

  it('handles single-object-instead-of-array Autores, Destinatarios, and respostas', () => {
    const singleObjectRecord = {
      Id: '999001',
      Nr: '1',
      Legislatura: 'XVII',
      Sessao: '1',
      Tipo: 'Pergunta',
      ReqTipo: 'AC',
      Assunto: 'Registo com objetos simples em vez de listas',
      DtEntrada: '2026-11-01',
      DataEnvio: '2026-11-02',
      Ficheiro: '',
      Autores: { GP: 'PS', idCadastro: '5001', nome: 'Ana Costa' },
      Destinatarios: {
        nomeEntidade: 'Ministra da Saúde',
        dataEnvio: '2026-11-02',
        prorrogado: null,
        dataProrrogacao: null,
        prazoProrrogacao: null,
        devolvido: null,
        retirado: null,
        respostas: {
          dataResposta: '2026-11-20',
          entidade: 'Ministra da Saúde',
          ficheiro: '',
          ficheiroComTipo: {
            tipo: 'Resposta',
            url: 'http://app.parlamento.pt/webutils/docs/doc.pdf?fich=test.pdf',
          },
        },
      },
    };

    const parsed = parseGovernmentQuestions([singleObjectRecord], new Map(), AS_OF);
    expect(parsed.questions).toHaveLength(1);
    expect(parsed.authors).toHaveLength(1);
    expect(parsed.addressees).toHaveLength(1);
    expect(parsed.addressees[0]?.answered_at).toBe('2026-11-20');
    expect(parsed.addressees[0]?.answer_url).toBe(
      'https://app.parlamento.pt/webutils/docs/doc.pdf?fich=test.pdf'
    );
  });
});

describe('upsertGovernmentQuestions', () => {
  it('performs idempotent upserts with expected onConflict keys', async () => {
    const calls: Array<{ table: string; onConflict: string; count: number }> = [];
    const mockClient: UpsertTableClient = {
      from: (table: string) => ({
        upsert: (rows: unknown[], options: { onConflict: string }) => {
          calls.push({ table, onConflict: options.onConflict, count: rows.length });
          const typedRows = rows as Array<{ external_id?: string }>;
          return Object.assign(Promise.resolve({ error: null }), {
            select: () =>
              Promise.resolve({
                data: typedRows.map((r) => ({
                  id: `uuid-${r.external_id}`,
                  external_id: String(r.external_id),
                })),
                error: null,
              }),
          });
        },
      }),
    };

    const deputyMap = new Map<number, string>([[8246, 'dep-uuid-1']]);
    const first = await upsertGovernmentQuestions(fixture, deputyMap, mockClient, AS_OF);
    const second = await upsertGovernmentQuestions(fixture, deputyMap, mockClient, AS_OF);

    expect(first.failedBatches).toBe(0);
    expect(first.questionsUpserted).toBe(11);
    expect(second).toEqual(first);

    expect(calls.slice(0, 3)).toEqual([
      { table: 'government_questions', onConflict: 'external_id', count: 11 },
      {
        table: 'government_question_authors',
        onConflict: 'question_id,cadastro_id',
        count: first.authorsUpserted,
      },
      {
        table: 'government_question_addressees',
        onConflict: 'question_id,addressee_index',
        count: first.addresseesUpserted,
      },
    ]);
  });
});
