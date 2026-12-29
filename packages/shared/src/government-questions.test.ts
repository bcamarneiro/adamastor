import { describe, expect, it } from 'vitest';
import {
  classifyQuestionAddressee,
  computeMedian,
  computeQuestionDeadline,
  daysBetweenIsoDates,
  type QuestionAddresseeInput,
  questionOfficialUrl,
  summarizeGovernmentQuestions,
} from './government-questions';

function makeInput(overrides: Partial<QuestionAddresseeInput> = {}): QuestionAddresseeInput {
  return {
    questionId: 'q-1',
    entityName: 'Ministra da Saúde',
    sentAt: '2026-10-01',
    isExtended: false,
    extendedAt: null,
    extensionDays: null,
    answeredAt: null,
    isWithdrawn: false,
    isReturned: false,
    authorGroups: ['PS'],
    ...overrides,
  };
}

describe('questionOfficialUrl', () => {
  it('builds the official parlamento.pt detail URL', () => {
    expect(questionOfficialUrl('187797')).toBe(
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797'
    );
  });
});

describe('daysBetweenIsoDates', () => {
  it('computes calendar day differences without timezone drift', () => {
    expect(daysBetweenIsoDates('2026-03-01', '2026-03-31')).toBe(30);
    expect(daysBetweenIsoDates('2026-03-23', '2026-05-15')).toBe(53);
    expect(daysBetweenIsoDates('2026-03-31', '2026-03-01')).toBe(-30);
  });

  it('returns null for invalid or missing dates', () => {
    expect(daysBetweenIsoDates(null, '2026-03-31')).toBeNull();
    expect(daysBetweenIsoDates('2026-02-30', '2026-03-31')).toBeNull();
    expect(daysBetweenIsoDates('not-a-date', '2026-03-31')).toBeNull();
  });
});

describe('computeQuestionDeadline', () => {
  it('defaults to 30 calendar days after sentAt', () => {
    expect(
      computeQuestionDeadline({
        sentAt: '2026-10-01',
        isExtended: false,
        extendedAt: null,
        extensionDays: null,
      })
    ).toBe('2026-10-31');
  });

  it('uses extendedAt + extensionDays when extended', () => {
    expect(
      computeQuestionDeadline({
        sentAt: '2026-03-23',
        isExtended: true,
        extendedAt: '2026-04-15',
        extensionDays: 30,
      })
    ).toBe('2026-05-15');
  });

  it('supports 45-day extensions', () => {
    expect(
      computeQuestionDeadline({
        sentAt: '2026-08-31',
        isExtended: true,
        extendedAt: '2026-09-30',
        extensionDays: 45,
      })
    ).toBe('2026-11-14');
  });

  it('defaults extensionDays to 30 when prorrogado is true but extensionDays is null', () => {
    expect(
      computeQuestionDeadline({
        sentAt: '2025-11-25',
        isExtended: true,
        extendedAt: '2025-12-23',
        extensionDays: null,
      })
    ).toBe('2026-01-22');
  });

  it('falls back to sentAt + 30 + extensionDays when extendedAt is missing', () => {
    expect(
      computeQuestionDeadline({
        sentAt: '2026-01-01',
        isExtended: true,
        extendedAt: null,
        extensionDays: 30,
      })
    ).toBe('2026-03-02');
  });

  it('never sets an extended deadline earlier than the base 30-day deadline', () => {
    expect(
      computeQuestionDeadline({
        sentAt: '2026-10-01',
        isExtended: true,
        extendedAt: '2026-10-02',
        extensionDays: 10,
      })
    ).toBe('2026-10-31');
  });
});

describe('classifyQuestionAddressee', () => {
  it('excludes withdrawn addressees even if an answer date exists', () => {
    const res = classifyQuestionAddressee(
      makeInput({ isWithdrawn: true, answeredAt: '2026-10-15' }),
      '2026-12-29'
    );
    expect(res.status).toBe('withdrawn');
    expect(res.counted).toBe(false);
  });

  it('excludes returned addressees', () => {
    const res = classifyQuestionAddressee(makeInput({ isReturned: true }), '2026-12-29');
    expect(res.status).toBe('returned');
    expect(res.counted).toBe(false);
  });

  it('excludes unsent addressees (missing sentAt)', () => {
    const res = classifyQuestionAddressee(makeInput({ sentAt: null }), '2026-12-29');
    expect(res.status).toBe('unsent');
    expect(res.counted).toBe(false);
  });

  it('classifies answered addressees and calculates answerDays', () => {
    const res = classifyQuestionAddressee(
      makeInput({ sentAt: '2026-10-01', answeredAt: '2026-10-29' }),
      '2026-12-29'
    );
    expect(res.status).toBe('answered');
    expect(res.counted).toBe(true);
    expect(res.answerDays).toBe(28);
    expect(res.daysOverdue).toBeNull();
  });

  it('treats exactly 30 days after sentAt as still within deadline (not overdue)', () => {
    const res = classifyQuestionAddressee(
      makeInput({ sentAt: '2026-10-01', answeredAt: null }),
      '2026-10-31'
    );
    expect(res.status).toBe('awaiting');
    expect(res.daysWaiting).toBe(30);
    expect(res.daysOverdue).toBeNull();
  });

  it('treats 31 days after sentAt as overdue by 1 day', () => {
    const res = classifyQuestionAddressee(
      makeInput({ sentAt: '2026-10-01', answeredAt: null }),
      '2026-11-01'
    );
    expect(res.status).toBe('overdue');
    expect(res.daysWaiting).toBe(31);
    expect(res.daysOverdue).toBe(1);
  });

  it('respects extended deadline before marking overdue', () => {
    const item = makeInput({
      sentAt: '2026-10-01',
      isExtended: true,
      extendedAt: '2026-10-28',
      extensionDays: 30,
      answeredAt: null,
    });
    // Base deadline 2026-10-31 passed, extended deadline is 2026-11-27
    expect(classifyQuestionAddressee(item, '2026-11-15').status).toBe('awaiting');
    expect(classifyQuestionAddressee(item, '2026-11-27').status).toBe('awaiting');
    const overdue = classifyQuestionAddressee(item, '2026-11-28');
    expect(overdue.status).toBe('overdue');
    expect(overdue.daysOverdue).toBe(1);
  });
});

describe('computeMedian', () => {
  it('returns null for empty list', () => {
    expect(computeMedian([])).toBeNull();
  });

  it('computes odd and even medians accurately', () => {
    expect(computeMedian([40, 10, 29])).toBe(29);
    expect(computeMedian([10, 20, 30, 40])).toBe(25);
  });
});

describe('summarizeGovernmentQuestions', () => {
  it('aggregates per addressee, excludes withdrawn/returned/unsent, sorts ministries alphabetically, and counts distinct questions per group', () => {
    const items: QuestionAddresseeInput[] = [
      // Q1: 2 addressees (both counted), 2 co-authors in IL -> IL counts Q1 ONCE
      makeInput({
        questionId: 'q-1',
        entityName: 'Ministro das Infraestruturas',
        sentAt: '2026-10-01',
        answeredAt: '2026-10-21', // 20 days
        authorGroups: ['IL', 'IL'],
      }),
      makeInput({
        questionId: 'q-1',
        entityName: 'Ministra da Saúde',
        sentAt: '2026-10-01',
        answeredAt: null, // overdue on 2026-12-29
        authorGroups: ['IL', 'IL'],
      }),
      // Q2: answered in 40 days, co-authored by PS and L
      makeInput({
        questionId: 'q-2',
        entityName: 'Ministra da Saúde',
        sentAt: '2026-10-01',
        answeredAt: '2026-11-10', // 40 days
        authorGroups: ['PS', 'L'],
      }),
      // Q3: awaiting within deadline, authored by PS
      makeInput({
        questionId: 'q-3',
        entityName: 'Ministra da Cultura',
        sentAt: '2026-12-15',
        answeredAt: null,
        authorGroups: ['PS'],
      }),
      // Q4: withdrawn (excluded from totals and group counts)
      makeInput({
        questionId: 'q-4',
        entityName: 'Ministra da Cultura',
        sentAt: '2026-10-01',
        isWithdrawn: true,
        authorGroups: ['CH'],
      }),
      // Q5: returned (excluded)
      makeInput({
        questionId: 'q-5',
        entityName: 'Ministra da Saúde',
        sentAt: '2026-10-01',
        isReturned: true,
        authorGroups: ['CH'],
      }),
      // Q6: missing entity name (counted in totals, tracked in unattributedEntityCount)
      makeInput({
        questionId: 'q-6',
        entityName: null,
        sentAt: '2026-12-20',
        answeredAt: null,
        authorGroups: ['BE'],
      }),
    ];

    const summary = summarizeGovernmentQuestions(items, '2026-12-29');

    expect(summary.totals).toEqual({
      sent: 5,
      answered: 2,
      awaiting: 2,
      overdue: 1,
      excludedWithdrawn: 1,
      excludedReturned: 1,
      excludedUnsent: 0,
      medianAnswerDays: 30, // median of [20, 40]
    });

    expect(summary.unattributedEntityCount).toBe(1);

    // Sorted alphabetically (pt-PT)
    expect(summary.byMinistry.map((m) => m.entityName)).toEqual([
      'Ministra da Cultura',
      'Ministra da Saúde',
      'Ministro das Infraestruturas',
    ]);

    expect(summary.byMinistry).toEqual([
      {
        entityName: 'Ministra da Cultura',
        sent: 1,
        answered: 0,
        awaiting: 1,
        overdue: 0,
        medianAnswerDays: null,
      },
      {
        entityName: 'Ministra da Saúde',
        sent: 2,
        answered: 1,
        awaiting: 0,
        overdue: 1,
        medianAnswerDays: 40,
      },
      {
        entityName: 'Ministro das Infraestruturas',
        sent: 1,
        answered: 1,
        awaiting: 0,
        overdue: 0,
        medianAnswerDays: 20,
      },
    ]);

    // Distinct questions per group, sorted alphabetically; CH excluded because Q4/Q5 not counted
    expect(summary.byGroup).toEqual([
      { group: 'BE', questions: 1 },
      { group: 'IL', questions: 1 },
      { group: 'L', questions: 1 },
      { group: 'PS', questions: 2 },
    ]);
  });

  it('returns null medians and empty lists for empty input', () => {
    const summary = summarizeGovernmentQuestions([], '2026-12-29');
    expect(summary.totals.sent).toBe(0);
    expect(summary.totals.medianAnswerDays).toBeNull();
    expect(summary.byMinistry).toEqual([]);
    expect(summary.byGroup).toEqual([]);
  });
});
