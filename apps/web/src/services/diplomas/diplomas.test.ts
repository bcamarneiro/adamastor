import { describe, expect, it } from 'vitest';
import {
  calendarDaysBetween,
  computeTimelineMetrics,
  type DiplomaTimelineData,
  diplomaPath,
  filterRelevantVotes,
  formatDaysLabel,
  formatDiplomaRef,
  formatDurationDays,
  initiativeTypeName,
  isMissingRelationError,
} from './diplomas';

const BASE_DIPLOMA: DiplomaTimelineData['diploma'] = {
  external_id: '125303',
  type: 'Lei',
  type_code: 'L',
  number: '5-A',
  civil_year: 2026,
  session: 1,
  legislature: 17,
  title: 'Lei de transparência',
  text_url: 'https://app.parlamento.pt/doc.pdf',
  observations: null,
  is_published_dr: true,
  published_at: '2026-01-28',
  dr_number: '19',
  dr_type: 'DR I série',
  dr_url: 'http://data.dre.pt/eli/diario/1/19/2026/0/pt/html',
  dar_published_at: '2026-01-08',
  dar_number: '122',
  dar_url: 'https://debates.parlamento.pt/dar',
  decree_external_id: '125270',
  decree_number: '34',
  decree_year: 2026,
  activity_date: '2026-01-28',
  superseded_by_external_id: null,
  publications: [],
  diploma_initiatives: [],
};

describe('diplomas helpers', () => {
  it('formats official diploma references including Numero2 suffixes', () => {
    expect(formatDiplomaRef({ type: 'Lei', number: '73-A', civil_year: 2025 })).toBe(
      'Lei n.º 73-A/2025'
    );
    expect(formatDiplomaRef({ type: 'Lei', number: '19-B', civil_year: 2026 })).toBe(
      'Lei n.º 19-B/2026'
    );
    expect(formatDiplomaRef({ type: 'Deliberação', number: '4-PL', civil_year: 2025 })).toBe(
      'Deliberação n.º 4-PL/2025'
    );
    expect(
      formatDiplomaRef({
        type: 'Decreto da Assembleia da República',
        number: '122',
        civil_year: null,
      })
    ).toBe('Decreto da Assembleia da República n.º 122');
    expect(formatDiplomaRef({ type: 'Resolução', number: null, civil_year: 2026 })).toBe(
      'Resolução (2026)'
    );
    expect(formatDiplomaRef({ type: 'Resolução', number: null, civil_year: null })).toBe(
      'Resolução'
    );
  });

  it('builds encoded diploma paths and day duration labels', () => {
    expect(diplomaPath('125303')).toBe('/diplomas/125303');
    expect(formatDurationDays(0)).toBe('no mesmo dia');
    expect(formatDurationDays(1)).toBe('1 dia');
    expect(formatDurationDays(18)).toBe('18 dias');
    expect(formatDaysLabel(1)).toBe('1 dia');
    expect(formatDaysLabel(24)).toBe('24 dias');
  });

  it('computes calendar days safely without DST drift and rejects invalid or reversed ranges', () => {
    expect(calendarDaysBetween('2026-01-08', '2026-01-28')).toBe(20);
    // Across European spring-forward DST boundary (last Sunday of March 2026 = 29 Mar)
    expect(calendarDaysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(calendarDaysBetween('2026-05-18', '2026-05-18')).toBe(0);
    expect(calendarDaysBetween('2026-05-18', '2026-05-10')).toBeNull();
    expect(calendarDaysBetween(null, '2026-05-10')).toBeNull();
    expect(calendarDaysBetween('not-a-date', '2026-05-10')).toBeNull();
  });

  it('detects missing table/RPC errors so the UI falls back to sem dados', () => {
    expect(isMissingRelationError({ code: 'PGRST205', message: 'Could not find the table' })).toBe(
      true
    );
    expect(
      isMissingRelationError({ code: 'PGRST202', message: 'Could not find the function' })
    ).toBe(true);
    expect(
      isMissingRelationError({ code: '42P01', message: 'relation "diplomas" does not exist' })
    ).toBe(true);
    expect(isMissingRelationError({ status: 404 })).toBe(true);
    expect(isMissingRelationError({ code: '500', message: 'Network timeout' })).toBe(false);
    expect(isMissingRelationError(null)).toBe(false);
  });

  it('maps Parliament initiative type codes to Portuguese labels', () => {
    expect(initiativeTypeName('J')).toBe('Projeto de Lei');
    expect(initiativeTypeName('P')).toBe('Proposta de Lei');
    expect(initiativeTypeName('R')).toBe('Projeto de Resolução');
    expect(initiativeTypeName('D')).toBe('Projeto de Deliberação');
    expect(initiativeTypeName(null)).toBe('Iniciativa');
  });

  it('computes timeline milestones and step durations from originating initiatives and votes', () => {
    const timeline: DiplomaTimelineData = {
      diploma: BASE_DIPLOMA,
      supersededBy: null,
      lastSyncedAt: '2026-12-29T07:00:00.000Z',
      initiatives: [
        {
          id: 'ini-uuid-1',
          external_id: '315165',
          title: 'Projeto 1',
          number: '46',
          type: 'Projeto de Lei',
          status: 'Lei',
          submitted_at: '2025-07-10',
        },
        {
          id: 'ini-uuid-2',
          external_id: '315168',
          title: 'Projeto 2',
          number: '48',
          type: 'Projeto de Lei',
          status: 'Lei',
          submitted_at: '2025-07-01',
        },
      ],
      votes: [
        {
          external_id: 'v1',
          initiative_id: 'ini-uuid-1',
          session_number: 20,
          voted_at: '2025-10-15',
          result: 'approved',
          is_unanimous: false,
          parties_favor: ['PSD', 'PS'],
          parties_against: [],
          parties_abstain: ['CH'],
        },
        {
          external_id: 'v2',
          initiative_id: 'ini-uuid-1',
          session_number: 40,
          voted_at: '2025-12-19',
          result: 'approved',
          is_unanimous: false,
          parties_favor: ['PSD', 'PS'],
          parties_against: [],
          parties_abstain: ['CH'],
        },
        {
          external_id: 'v3',
          initiative_id: 'ini-uuid-2',
          session_number: 41,
          voted_at: '2025-12-20',
          result: 'rejected',
          is_unanimous: false,
          parties_favor: [],
          parties_against: ['PSD'],
          parties_abstain: [],
        },
      ],
    };

    const metrics = computeTimelineMetrics(timeline);
    expect(metrics.submittedAt).toBe('2025-07-01');
    expect(metrics.finalVoteAt).toBe('2025-12-19');
    expect(metrics.darPublishedAt).toBe('2026-01-08');
    expect(metrics.publishedAt).toBe('2026-01-28');
    expect(metrics.daysSubmittedToVote).toBe(171);
    expect(metrics.daysVoteToDar).toBe(20);
    expect(metrics.daysDarToDr).toBe(20);
    expect(metrics.darAfterDr).toBe(false);
    expect(metrics.daysVoteToPublished).toBe(40);
  });

  it('bounds votes of an earlier/superseded or unpublished Decreto by its own DAR date', () => {
    const supersededDecree: DiplomaTimelineData = {
      diploma: {
        ...BASE_DIPLOMA,
        external_id: '105163',
        type: 'Decreto da Assembleia da República',
        type_code: 'D',
        number: '17',
        civil_year: 2025,
        is_published_dr: false,
        published_at: null,
        dar_published_at: '2025-11-05',
        superseded_by_external_id: '135585',
      },
      supersededBy: null,
      lastSyncedAt: null,
      initiatives: [
        {
          id: 'ini-315160',
          external_id: '315160',
          title: 'Proposta de Lei da Nacionalidade',
          number: '1',
          type: 'Proposta de Lei',
          status: 'Lei',
          submitted_at: '2025-06-20',
        },
      ],
      votes: [
        {
          external_id: 'v-2025',
          initiative_id: 'ini-315160',
          session_number: 25,
          voted_at: '2025-10-28',
          result: 'approved',
          is_unanimous: false,
          parties_favor: ['PSD', 'CH'],
          parties_against: ['PS'],
          parties_abstain: [],
        },
        // Later 2026 re-vote after Constitutional Court review — must NOT count for Decreto 17/2025
        {
          external_id: 'v-2026-revote',
          initiative_id: 'ini-315160',
          session_number: 72,
          voted_at: '2026-03-31',
          result: 'approved',
          is_unanimous: false,
          parties_favor: ['PSD', 'CH'],
          parties_against: ['PS'],
          parties_abstain: [],
        },
      ],
    };

    const relevant = filterRelevantVotes(supersededDecree);
    expect(relevant.map((v) => v.external_id)).toEqual(['v-2025']);

    const metrics = computeTimelineMetrics(supersededDecree);
    expect(metrics.finalVoteAt).toBe('2025-10-28');
    expect(metrics.daysVoteToDar).toBe(8);
  });

  it('flags darAfterDr and returns null daysDarToDr when DAR date is after DR date', () => {
    const rar172: DiplomaTimelineData = {
      diploma: {
        ...BASE_DIPLOMA,
        external_id: '105161',
        type: 'Resolução da Assembleia da República',
        type_code: 'A',
        number: '172',
        civil_year: 2025,
        is_published_dr: true,
        published_at: '2025-11-04',
        dar_published_at: '2025-11-05',
      },
      supersededBy: null,
      lastSyncedAt: null,
      initiatives: [],
      votes: [],
    };

    const metrics = computeTimelineMetrics(rar172);
    expect(metrics.darAfterDr).toBe(true);
    expect(metrics.daysDarToDr).toBeNull();
  });

  it('returns null durations when dates are missing (sem dados)', () => {
    const timeline: DiplomaTimelineData = {
      diploma: {
        ...BASE_DIPLOMA,
        external_id: '125331',
        type: 'Resolução',
        type_code: 'R',
        number: null,
        is_published_dr: false,
        published_at: null,
        dr_number: null,
        dr_type: null,
        dr_url: null,
        dar_published_at: null,
        dar_number: null,
        dar_url: null,
        decree_external_id: null,
        decree_number: null,
        decree_year: null,
        activity_date: null,
      },
      supersededBy: null,
      lastSyncedAt: null,
      initiatives: [],
      votes: [],
    };

    const metrics = computeTimelineMetrics(timeline);
    expect(metrics.submittedAt).toBeNull();
    expect(metrics.finalVoteAt).toBeNull();
    expect(metrics.darPublishedAt).toBeNull();
    expect(metrics.publishedAt).toBeNull();
    expect(metrics.darAfterDr).toBe(false);
    expect(metrics.daysVoteToPublished).toBeNull();
  });
});
