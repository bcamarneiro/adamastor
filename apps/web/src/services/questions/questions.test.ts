import { describe, expect, it } from 'vitest';
import {
  buildQuestionListItem,
  formatAuthorsSummary,
  formatDays,
  formatIsoDatePt,
  formatLongDatePt,
  formatQuestionReference,
  type GovernmentQuestionListRow,
  isMissingTableError,
  normalizeSummaryRpcPayload,
  resolveQuestionsDataDate,
  sortMinistrySummaries,
} from './questions';

function makeListRow(
  overrides: Partial<GovernmentQuestionListRow> = {}
): GovernmentQuestionListRow {
  return {
    id: 'addr-1',
    question_id: 'q-1',
    external_id: '187797',
    number: '50',
    legislature: 17,
    legislature_roman: 'XVII',
    session: 1,
    subject: 'Tempo de espera nas urgências hospitalares',
    submitted_at: '2026-09-30',
    document_url: null,
    official_url:
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797',
    addressee_index: 0,
    entity_name: 'Ministra da Saúde',
    sent_at: '2026-10-01',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    answered_at: '2026-10-25',
    answer_entity: 'Ministra da Saúde',
    answer_url: null,
    deadline_date: '2026-10-31',
    first_author_name: 'Ana Costa',
    first_author_group: 'PS',
    author_count: 1,
    author_groups: ['PS'],
    ...overrides,
  };
}

describe('isMissingTableError', () => {
  it('recognizes Postgres and PostgREST missing table/view/function errors', () => {
    expect(isMissingTableError({ code: '42P01' })).toBe(true);
    expect(isMissingTableError({ code: '42883' })).toBe(true);
    expect(isMissingTableError({ code: 'PGRST205' })).toBe(true);
    expect(isMissingTableError({ code: 'PGRST202' })).toBe(true);
    expect(isMissingTableError({ status: 404 })).toBe(true);
    expect(
      isMissingTableError({
        message: 'Could not find the function public.get_government_questions_summary',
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

  it('formats compact author summaries without listing every co-author', () => {
    expect(
      formatAuthorsSummary({
        firstAuthorName: null,
        firstAuthorGroup: null,
        authorCount: 0,
        authorGroups: [],
      })
    ).toBe('Autores: sem dados');

    expect(
      formatAuthorsSummary({
        firstAuthorName: 'Ana Costa',
        firstAuthorGroup: 'PS',
        authorCount: 1,
        authorGroups: ['PS'],
      })
    ).toBe('Autor: Ana Costa (PS)');

    expect(
      formatAuthorsSummary({
        firstAuthorName: 'Ana Costa',
        firstAuthorGroup: 'IL',
        authorCount: 9,
        authorGroups: ['IL'],
      })
    ).toBe('Autores: Ana Costa e mais 8 (IL)');

    expect(
      formatAuthorsSummary({
        firstAuthorName: 'Ana Costa',
        firstAuthorGroup: 'PS',
        authorCount: 3,
        authorGroups: ['L', 'PS'],
      })
    ).toBe('Autores: Ana Costa (PS) e mais 2 · Grupos: L, PS');
  });
});

describe('buildQuestionListItem & normalizeSummaryRpcPayload', () => {
  it('classifies list view rows with the shared rules', () => {
    const answered = buildQuestionListItem(makeListRow(), '2026-12-29');
    expect(answered.classification.status).toBe('answered');
    expect(answered.classification.answerDays).toBe(24);

    const overdue = buildQuestionListItem(
      makeListRow({ sent_at: '2026-08-01', answered_at: null, deadline_date: '2026-08-31' }),
      '2026-12-29'
    );
    expect(overdue.classification.status).toBe('overdue');
    expect(overdue.classification.daysOverdue).toBe(120);
  });

  it('normalizes summary RPC payloads and sorts ministries and groups in pt-PT order', () => {
    const { summary, latestRecordDate } = normalizeSummaryRpcPayload({
      totals: {
        sent: 10,
        answered: 6,
        awaiting: 2,
        overdue: 2,
        excludedWithdrawn: 1,
        excludedReturned: 0,
        excludedUnsent: 0,
        medianAnswerDays: 29,
      },
      byMinistry: [
        {
          entityName: 'Ministro das Infraestruturas',
          sent: 4,
          answered: 3,
          awaiting: 1,
          overdue: 0,
          medianAnswerDays: 20,
        },
        {
          entityName: 'Ministra da Saúde',
          sent: 6,
          answered: 3,
          awaiting: 1,
          overdue: 2,
          medianAnswerDays: 35,
        },
      ],
      byGroup: [
        { group: 'PS', questions: 6 },
        { group: 'IL', questions: 4 },
      ],
      unattributedEntityCount: 0,
      latestRecordDate: '2026-12-28',
    });

    expect(summary.byMinistry.map((m) => m.entityName)).toEqual([
      'Ministra da Saúde',
      'Ministro das Infraestruturas',
    ]);
    expect(summary.byGroup.map((g) => g.group)).toEqual(['IL', 'PS']);
    expect(latestRecordDate).toBe('2026-12-28');
    expect(resolveQuestionsDataDate(latestRecordDate, '2026-12-29T07:00:00Z')).toBe('2026-12-29');
    expect(resolveQuestionsDataDate(latestRecordDate, null)).toBe('2026-12-28');
    expect(resolveQuestionsDataDate(null, null)).toBeNull();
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
