import { describe, expect, it } from 'vitest';
import {
  buildQuestionItem,
  filterGovernmentQuestions,
  formatDays,
  formatIsoDatePt,
  formatLongDatePt,
  formatQuestionReference,
  type GovernmentQuestionAddresseeRow,
  isMissingTableError,
  resolveQuestionsDataDate,
  sortMinistrySummaries,
} from './questions';

function makeRow(
  overrides: Partial<GovernmentQuestionAddresseeRow> = {},
  questionOverrides: Partial<NonNullable<GovernmentQuestionAddresseeRow['question']>> = {}
): GovernmentQuestionAddresseeRow {
  return {
    id: 'addr-1',
    question_id: 'q-1',
    addressee_index: 0,
    entity_name: 'Ministra da Saúde',
    sent_at: '2026-10-01',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    is_resent: false,
    resent_at: null,
    is_returned: false,
    is_withdrawn: false,
    answered_at: '2026-10-25',
    answer_entity: 'Ministra da Saúde',
    answer_url: null,
    answer_count: 1,
    question: {
      id: 'q-1',
      external_id: '187797',
      number: '50',
      legislature: 17,
      legislature_roman: 'XVII',
      session: 1,
      question_type: 'Pergunta',
      req_type: 'AC',
      subject: 'Tempo de espera nas urgências hospitalares',
      submitted_at: '2026-09-30',
      sent_at: '2026-10-01',
      document_url: null,
      official_url:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797',
      authors: [
        {
          id: 'aut-1',
          question_id: 'q-1',
          deputy_id: 'dep-1',
          cadastro_id: 5001,
          author_name: 'Ana Costa',
          party_acronym: 'PS',
          author_order: 0,
        },
      ],
      ...questionOverrides,
    },
    ...overrides,
  };
}

describe('isMissingTableError', () => {
  it('recognizes Postgres and PostgREST missing-table errors', () => {
    expect(isMissingTableError({ code: '42P01' })).toBe(true);
    expect(isMissingTableError({ code: 'PGRST205' })).toBe(true);
    expect(isMissingTableError({ status: 404 })).toBe(true);
    expect(
      isMissingTableError({
        message: "Could not find the table 'public.government_questions' in the schema cache",
      })
    ).toBe(true);
  });

  it('returns false for generic network errors', () => {
    expect(isMissingTableError(new Error('Failed to fetch'))).toBe(false);
    expect(isMissingTableError({ code: '500', message: 'Internal error' })).toBe(false);
  });
});

describe('formatting helpers', () => {
  it('formats days with PT-PT grammar and returns sem dados for null', () => {
    expect(formatDays(null)).toBe('sem dados');
    expect(formatDays(undefined)).toBe('sem dados');
    expect(formatDays(1)).toBe('1 dia');
    expect(formatDays(29)).toBe('29 dias');
    expect(formatDays(28.5)).toBe('28,5 dias');
  });

  it('formats ISO dates and question references', () => {
    expect(formatIsoDatePt('2026-07-24')).toBe('24/07/2026');
    expect(formatIsoDatePt(null)).toBe('sem dados');
    expect(formatLongDatePt('2026-12-29')).toBe('29 de dezembro de 2026');
    expect(formatLongDatePt(null)).toBe('sem dados');
    expect(formatQuestionReference({ number: '50', legislatureRoman: 'XVII', session: 1 })).toBe(
      'Pergunta n.º 50/XVII/1'
    );
  });
});

describe('filterGovernmentQuestions', () => {
  const AS_OF = '2026-12-29';
  const items = [
    buildQuestionItem(
      makeRow({ id: 'a1', sent_at: '2026-10-01', answered_at: '2026-10-25' }),
      AS_OF
    ),
    buildQuestionItem(
      makeRow(
        {
          id: 'a2',
          question_id: 'q-2',
          entity_name: 'Ministro das Infraestruturas e Habitação',
          sent_at: '2026-12-20',
          answered_at: null,
        },
        {
          id: 'q-2',
          external_id: '200002',
          number: '120',
          subject: 'Obras na linha ferroviária do Norte',
          authors: [
            {
              id: 'aut-2',
              question_id: 'q-2',
              deputy_id: 'dep-2',
              cadastro_id: 5002,
              author_name: 'João Silva',
              party_acronym: 'IL',
              author_order: 0,
            },
          ],
        }
      ),
      AS_OF
    ),
    buildQuestionItem(
      makeRow(
        {
          id: 'a3',
          question_id: 'q-3',
          entity_name: 'Ministra da Saúde',
          sent_at: '2026-08-01',
          answered_at: null,
        },
        {
          id: 'q-3',
          external_id: '200003',
          number: '80',
          subject: 'Falta de médicos de família em Évora',
        }
      ),
      AS_OF
    ),
    // Withdrawn: must be excluded from filtered results
    buildQuestionItem(
      makeRow({ id: 'a4', question_id: 'q-4', is_withdrawn: true }, { id: 'q-4' }),
      AS_OF
    ),
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  it('excludes withdrawn items and sorts most recent first', () => {
    const res = filterGovernmentQuestions(items, {});
    expect(res.map((r) => r.id)).toEqual(['a2', 'a1', 'a3']);
  });

  it('filters by state, entity, group, and accent-insensitive text', () => {
    expect(filterGovernmentQuestions(items, { status: 'overdue' }).map((r) => r.id)).toEqual([
      'a3',
    ]);
    expect(filterGovernmentQuestions(items, { status: 'awaiting' }).map((r) => r.id)).toEqual([
      'a2',
    ]);
    expect(filterGovernmentQuestions(items, { group: 'IL' }).map((r) => r.id)).toEqual(['a2']);
    expect(
      filterGovernmentQuestions(items, { entity: 'Ministra da Saúde' }).map((r) => r.id)
    ).toEqual(['a1', 'a3']);
    // Accent-insensitive search ("evora" matches "Évora")
    expect(filterGovernmentQuestions(items, { search: 'evora' }).map((r) => r.id)).toEqual(['a3']);
    expect(filterGovernmentQuestions(items, { search: 'joao silva' }).map((r) => r.id)).toEqual([
      'a2',
    ]);
  });

  it('resolves the latest data date from sync_state or records', () => {
    expect(resolveQuestionsDataDate(items, '2026-12-29T07:00:00Z')).toBe('2026-12-29');
    expect(resolveQuestionsDataDate(items, null)).toBe('2026-12-20');
    expect(resolveQuestionsDataDate([], null)).toBeNull();
  });
});

describe('sortMinistrySummaries', () => {
  const rows = [
    {
      entityName: 'Ministro das Infraestruturas',
      sent: 10,
      answered: 8,
      awaiting: 1,
      overdue: 1,
      medianAnswerDays: 35,
    },
    {
      entityName: 'Ministra da Saúde',
      sent: 20,
      answered: 0,
      awaiting: 10,
      overdue: 10,
      medianAnswerDays: null,
    },
    {
      entityName: 'Ministra do Ambiente',
      sent: 15,
      answered: 12,
      awaiting: 2,
      overdue: 1,
      medianAnswerDays: 18,
    },
  ];

  it('sorts alphabetically by default and keeps null medians at the bottom', () => {
    expect(sortMinistrySummaries(rows, 'entity', 'asc').map((r) => r.entityName)).toEqual([
      'Ministra da Saúde',
      'Ministra do Ambiente',
      'Ministro das Infraestruturas',
    ]);

    expect(sortMinistrySummaries(rows, 'median', 'asc').map((r) => r.entityName)).toEqual([
      'Ministra do Ambiente',
      'Ministro das Infraestruturas',
      'Ministra da Saúde',
    ]);

    expect(sortMinistrySummaries(rows, 'median', 'desc').map((r) => r.entityName)).toEqual([
      'Ministro das Infraestruturas',
      'Ministra do Ambiente',
      'Ministra da Saúde',
    ]);
  });
});
