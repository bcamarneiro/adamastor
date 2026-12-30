import { describe, expect, it } from 'vitest';
import {
  formatWeekQuestionCode,
  groupDistrictWeekActivity,
  isLawProposalVote,
  selectWeekVotes,
  type WeekDistrictDeputy,
  type WeekInitiativeRow,
  type WeekQuestionRow,
  type WeekVoteRow,
  weekPath,
} from './week';

function makeVote(overrides: Partial<WeekVoteRow> = {}): WeekVoteRow {
  return {
    external_id: 'V-100',
    initiative_id: 'ini-1',
    session_number: 10,
    voted_at: '2026-12-16',
    result: 'approved',
    is_unanimous: false,
    parties_favor: ['PSD', 'PS'],
    parties_against: ['CH'],
    parties_abstain: ['IL'],
    initiatives: {
      external_id: 'INI-1',
      number: '10/XVII',
      type: 'Projeto de Lei',
      type_desc: null,
      title: 'Proposta de exemplo',
      status: 'Votação na generalidade',
    },
    ...overrides,
  };
}

describe('week vote selection rule', () => {
  it('recognises law proposals by type, whatever their latest phase', () => {
    const of = (type: string | null) =>
      isLawProposalVote(
        makeVote({
          initiatives: {
            external_id: '1',
            number: '1',
            type,
            title: 'A',
            status: 'Lei (Publicação DR)',
          },
        })
      );
    expect(of('Projeto de Lei')).toBe(true);
    expect(of('Proposta de Lei')).toBe(true);
    expect(of('Projeto de Resolução')).toBe(false);
    expect(of(null)).toBe(false);
    expect(isLawProposalVote(makeVote({ initiatives: null }))).toBe(false);
  });

  it('orders law proposals first, then newest date, then official id ascending, up to 5', () => {
    const votes: WeekVoteRow[] = [
      makeVote({
        external_id: 'V-06',
        voted_at: '2026-12-18',
        initiatives: {
          external_id: 'I-6',
          number: '6',
          type: 'Projeto de Resolução',
          title: 'Resolução mais recente',
          status: 'Votação na generalidade',
        },
      }),
      makeVote({
        external_id: 'V-02',
        voted_at: '2026-12-15',
        initiatives: {
          external_id: 'I-2',
          number: '2',
          type: 'Projeto de Lei',
          title: 'Lei mais antiga',
          status: 'Votação na generalidade',
        },
      }),
      makeVote({
        external_id: 'V-04',
        voted_at: '2026-12-17',
        initiatives: {
          external_id: 'I-4',
          number: '4',
          type: 'Projeto de Lei',
          title: 'Lei empate B',
          status: 'Votação na generalidade',
        },
      }),
      makeVote({
        external_id: 'V-03',
        voted_at: '2026-12-17',
        initiatives: {
          external_id: 'I-3',
          number: '3',
          type: 'Projeto de Lei',
          title: 'Lei empate A',
          status: 'Votação na generalidade',
        },
      }),
      makeVote({
        external_id: 'V-05',
        voted_at: '2026-12-18',
        initiatives: {
          external_id: 'I-5',
          number: '5',
          type: 'Projeto de Resolução',
          title: 'Resolução empate A',
          status: 'Votação na generalidade',
        },
      }),
      makeVote({
        external_id: 'V-01',
        voted_at: '2026-12-14',
        initiatives: {
          external_id: 'I-1',
          number: '1',
          type: 'Projeto de Resolução',
          title: 'Resolução antiga',
          status: 'Votação na generalidade',
        },
      }),
    ];

    const selected = selectWeekVotes(votes, 5);
    expect(selected.map((v) => v.external_id)).toEqual(['V-03', 'V-04', 'V-02', 'V-05', 'V-06']);
  });

  it('deduplicates repeated official ids and handles empty input', () => {
    const duplicate = makeVote({ external_id: 'V-10' });
    expect(selectWeekVotes([duplicate, duplicate])).toHaveLength(1);
    expect(selectWeekVotes([])).toEqual([]);
  });
});

describe('groupDistrictWeekActivity', () => {
  const deputies: WeekDistrictDeputy[] = [
    { id: 'd-3', short_name: 'Zélia Mendes', party_acronym: 'L', party_color: '#00AA00' },
    { id: 'd-1', short_name: 'Álvaro Costa', party_acronym: 'PS', party_color: '#FF66B2' },
    { id: 'd-2', short_name: 'Beatriz Silva', party_acronym: 'PSD', party_color: '#FF6600' },
  ];

  const initiatives: WeekInitiativeRow[] = [
    {
      external_id: 'INI-2',
      title: 'Zonas de proteção costeira',
      number: '22',
      type: 'Projeto de Lei',
      type_desc: null,
      status: 'Entrada',
      submitted_at: '2026-12-16',
      deputy_ids: ['d-1', 'd-3'],
    },
    {
      external_id: 'INI-1',
      title: 'Apoio à habitação jovem',
      number: '21',
      type: 'Projeto de Lei',
      type_desc: null,
      status: 'Entrada',
      submitted_at: '2026-12-15',
      deputy_ids: ['d-1'],
    },
  ];

  const questions: WeekQuestionRow[] = [
    {
      id: 'q-2',
      external_id: 'Q-2',
      number: '90',
      legislature_roman: 'XVII',
      session: 1,
      subject: 'Urgências hospitalares',
      sent_at: '2026-12-17',
      official_url: 'https://www.parlamento.pt/Pergunta/Q-2',
      entities: ['Ministério da Saúde'],
      deputy_ids: ['d-3'],
    },
    {
      id: 'q-1',
      external_id: 'Q-1',
      number: '89',
      legislature_roman: 'XVII',
      session: 1,
      subject: 'Acessos ferroviários',
      sent_at: '2026-12-16',
      official_url: 'https://www.parlamento.pt/Pergunta/Q-1',
      entities: ['Ministério das Infraestruturas'],
      deputy_ids: ['d-3'],
    },
  ];

  it('orders deputies, initiatives and questions alphabetically and skips deputies without records', () => {
    const result = groupDistrictWeekActivity(deputies, initiatives, questions);

    expect(result.deputies.map((entry) => entry.deputy.short_name)).toEqual([
      'Álvaro Costa',
      'Zélia Mendes',
    ]);
    expect(result.deputies[0].initiatives.map((i) => i.title)).toEqual([
      'Apoio à habitação jovem',
      'Zonas de proteção costeira',
    ]);
    expect(result.deputies[1].questions.map((q) => q.subject)).toEqual([
      'Acessos ferroviários',
      'Urgências hospitalares',
    ]);
    // Co-authored initiative is counted once in totalInitiatives.
    expect(result.totalInitiatives).toBe(2);
    expect(result.totalQuestions).toBe(2);
  });

  it('returns empty list when no district deputy has activity that week', () => {
    expect(groupDistrictWeekActivity(deputies, [], [])).toEqual({
      deputies: [],
      totalInitiatives: 0,
      totalQuestions: 0,
    });
  });
});

describe('weekPath and formatWeekQuestionCode', () => {
  it('builds /semana paths with optional district slug and validated week param', () => {
    expect(weekPath()).toBe('/semana');
    expect(weekPath('lisboa')).toBe('/semana/lisboa');
    expect(weekPath('lisboa', '2026-W51')).toBe('/semana/lisboa?semana=2026-W51');
    expect(weekPath(null, '2026-W51')).toBe('/semana?semana=2026-W51');
    expect(weekPath('lisboa', '2025-W53')).toBe('/semana/lisboa');
  });

  it('formats question references', () => {
    expect(formatWeekQuestionCode({ number: '42', legislature_roman: 'XVII', session: 1 })).toBe(
      'Pergunta n.º 42/XVII/1'
    );
    expect(formatWeekQuestionCode({ number: '42', legislature_roman: 'XVII', session: null })).toBe(
      'Pergunta n.º 42/XVII'
    );
  });
});
