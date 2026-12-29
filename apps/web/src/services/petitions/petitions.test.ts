import { describe, expect, it } from 'vitest';
import {
  buildPetitionTimeline,
  computePetitionFacts,
  daysBetweenIso,
  formatDurationDays,
  formatElapsedSincePrevious,
  formatHearingTitle,
  formatPetitionCode,
  formatSignatures,
  isMissingTableError,
  officialPetitionUrl,
  type PetitionCommitteeStep,
  SHOW_PETITION_AUTHOR,
} from './petitions';

describe('isMissingTableError', () => {
  it('recognizes PostgREST and Postgres missing-table errors', () => {
    expect(
      isMissingTableError({ code: '42P01', message: 'relation "petitions" does not exist' })
    ).toBe(true);
    expect(isMissingTableError({ code: 'PGRST205', message: 'Could not find the table' })).toBe(
      true
    );
    expect(isMissingTableError({ status: 404 })).toBe(true);
    expect(isMissingTableError({ code: '500', message: 'connection refused' })).toBe(false);
    expect(isMissingTableError(null)).toBe(false);
  });
});

describe('daysBetweenIso', () => {
  it('counts calendar days accurately and rejects reversed or invalid dates', () => {
    expect(daysBetweenIso('2025-07-16', '2025-07-16')).toBe(0);
    expect(daysBetweenIso('2025-07-16', '2025-07-18')).toBe(2);
    expect(daysBetweenIso('2025-07-16', '2026-04-21')).toBe(279);
    expect(daysBetweenIso('2026-04-21', '2025-07-16')).toBeNull();
    expect(daysBetweenIso(null, '2026-04-21')).toBeNull();
  });
});

describe('computePetitionFacts', () => {
  it('returns null for an empty dataset so the UI shows sem dados instead of zero', () => {
    expect(computePetitionFacts([])).toBeNull();
  });

  it('counts states in lifecycle order, extracts years, and computes median days to archive', () => {
    const facts = computePetitionFacts([
      {
        status: 'Concluída',
        entered_at: '2025-06-05',
        archived_at: '2025-09-10', // 97 days
        updated_at: '2026-12-28T07:00:00Z',
      },
      {
        status: 'Em apreciação',
        entered_at: '2025-07-22',
        archived_at: null,
        updated_at: '2026-12-29T07:00:00Z',
      },
      {
        status: 'Concluída',
        entered_at: '2026-01-10',
        archived_at: '2026-02-09', // 30 days
        updated_at: '2026-12-29T06:00:00Z',
      },
      {
        status: 'Proposta para apreciação em plenário',
        entered_at: '2026-02-01',
        archived_at: '2026-03-27', // 54 days
      },
    ]);

    expect(facts).not.toBeNull();
    expect(facts?.total).toBe(4);
    expect(facts?.byStatus).toEqual([
      { status: 'Em apreciação', count: 1 },
      { status: 'Proposta para apreciação em plenário', count: 1 },
      { status: 'Concluída', count: 2 },
    ]);
    // Sorted durations: [30, 54, 97] -> median 54
    expect(facts?.medianDaysToArchive).toBe(54);
    expect(facts?.archivedWithDatesCount).toBe(3);
    expect(facts?.years).toEqual([2026, 2025]);
    expect(facts?.latestUpdatedAt).toBe('2026-12-29T07:00:00Z');
  });
});

describe('buildPetitionTimeline', () => {
  it('orders all steps chronologically and calculates days elapsed at each step', () => {
    const steps: PetitionCommitteeStep[] = [
      {
        id: 'step-1',
        petition_id: 'pet-uuid',
        committee_external_id: '8453',
        committee_name: 'Comissão de Agricultura e Pescas',
        committee_number: '7',
        step_order: 0,
        status: 'Concluída',
        referred_at: '2025-07-18',
        admitted_at: '2025-09-09',
        reopened_at: '2025-09-09', // same as admitted_at -> omitted
        sent_to_par_at: '2026-04-22',
        archived_at: '2026-04-21',
        hearings: [
          {
            id: '179934',
            date: '2026-03-25',
            title: 'Audição em 2026-03-25 com Associação Exemplo',
            entities: null,
            type: null,
          },
        ],
        final_reports: [
          {
            date: '2026-04-21',
            vote_date: '2026-04-21',
            result: 'Aprovado',
            unanimous: true,
            title: 'Relatório',
            url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=1',
          },
        ],
        documents: [],
      },
    ];

    const timeline = buildPetitionTimeline(
      { external_id: '34251', entered_at: '2025-07-16', debate_at: '2026-12-18' },
      steps
    );

    expect(timeline.map((e) => e.kind)).toEqual([
      'entered',
      'referred',
      'admitted',
      'hearing',
      'report',
      'archived',
      'sent_to_par',
      'debate',
    ]);

    expect(timeline[0].daysSincePrevious).toBeNull();
    expect(timeline[1].daysSincePrevious).toBe(2); // 2025-07-16 -> 2025-07-18
    expect(timeline[2].daysSincePrevious).toBe(53); // 2025-07-18 -> 2025-09-09
    expect(timeline[3].detail).toBe(
      'Audição com Associação Exemplo (Comissão de Agricultura e Pescas)'
    );
    expect(timeline[3].detail).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(timeline[4].detail).toContain('Aprovado por unanimidade');
    expect(timeline[4].url).toBe('https://app.parlamento.pt/webutils/docs/doc.pdf?example=1');
    expect(timeline[5].daysSincePrevious).toBe(0); // same day as report
    expect(timeline[6].daysSincePrevious).toBe(1); // 2026-04-21 -> 2026-04-22
    expect(timeline[7].daysSincePrevious).toBe(240); // 2026-04-22 -> 2026-12-18
  });
});

describe('formatHearingTitle and privacy default', () => {
  it('drops redundant ISO date prefix when the step already shows the date', () => {
    expect(formatHearingTitle('Audição em 2026-03-25 com Associação Exemplo', '2026-03-25')).toBe(
      'Audição com Associação Exemplo'
    );
    expect(formatHearingTitle('Audição em 2026-03-25', '2026-03-25')).toBe('');
  });

  it('converts ISO dates to dd/mm/yyyy when no step date is present or another date remains', () => {
    expect(formatHearingTitle('Audição em 2026-03-25 com Associação Exemplo', null)).toBe(
      'Audição em 25/03/2026 com Associação Exemplo'
    );
    expect(formatHearingTitle('Reunião adiada para 2026-04-02', '2026-03-25')).toBe(
      'Reunião adiada para 02/04/2026'
    );
  });

  it('keeps petitioner display turned off by default', () => {
    expect(SHOW_PETITION_AUTHOR).toBe(false);
  });
});

describe('formatters and URLs', () => {
  it('formats petition codes, signatures, durations, and official Parliament links', () => {
    expect(formatPetitionCode({ number: '24', legislature_roman: 'XVII', session: '1' })).toBe(
      'Petição n.º 24/XVII/1'
    );
    expect(formatPetitionCode({ number: '24', legislature_roman: 'XVII', session: null })).toBe(
      'Petição n.º 24/XVII'
    );
    expect(formatSignatures(null)).toBe('sem dados');
    expect(formatDurationDays(null)).toBe('sem dados');
    expect(formatDurationDays(1)).toBe('1 dia');
    expect(formatDurationDays(54)).toBe('54 dias');
    expect(formatElapsedSincePrevious(0)).toBe('no mesmo dia');
    expect(formatElapsedSincePrevious(1)).toBe('1 dia depois');
    expect(officialPetitionUrl('34220')).toBe(
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePeticao.aspx?BID=34220'
    );
  });
});
