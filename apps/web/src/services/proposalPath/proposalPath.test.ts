import { describe, expect, it } from 'vitest';
import type { DecreeProcess, DecreeStep } from '../decrees/decrees';
import {
  buildProposalPath,
  type PathAgendaEvent,
  type PathDiploma,
  type PathInitiative,
  type PathPetition,
  type PathSources,
  type PathVote,
} from './proposalPath';

const TODAY = '2026-06-10';

function vote(overrides: Partial<PathVote> = {}): PathVote {
  return {
    external_id: 'V-1',
    session_number: 12,
    voted_at: '2026-02-20',
    result: 'approved',
    is_unanimous: false,
    parties_favor: ['PS'],
    parties_against: ['CH'],
    parties_abstain: null,
    ...overrides,
  };
}

function initiative(overrides: Partial<PathInitiative> = {}): PathInitiative {
  return {
    external_id: '100',
    title: 'Cria um programa de bibliotecas escolares',
    number: '10/XVII',
    type: 'Projeto de Lei',
    status: 'Votação na generalidade',
    submitted_at: '2026-01-15',
    votes: [],
    ...overrides,
  };
}

function petition(overrides: Partial<PathPetition> = {}): PathPetition {
  return {
    external_id: '500',
    number: '5',
    session: '1',
    legislature_roman: 'XVII',
    subject: 'Mais bibliotecas escolares',
    entered_at: '2025-11-03',
    originated_initiative_external_ids: ['100'],
    ...overrides,
  };
}

function agendaEvent(overrides: Partial<PathAgendaEvent> = {}): PathAgendaEvent {
  return {
    external_id: 700,
    event_date: '2026-02-18',
    title: 'Reunião plenária',
    event_type: 'plenary',
    committee: null,
    official_url: 'https://agenda.parlamento.pt/exemplo',
    initiative_external_ids: ['100'],
    ...overrides,
  };
}

function decreeStep(overrides: Partial<DecreeStep>): DecreeStep {
  return {
    kind: 'sent',
    code: '300',
    phase: 'Envio para promulgação',
    date: '2026-05-04',
    vote_result: null,
    court_ruling: null,
    url: null,
    ...overrides,
  };
}

function decree(overrides: Partial<DecreeProcess> = {}): DecreeProcess {
  return {
    decree_key: '900',
    decree_external_id: '900',
    legislature: 17,
    decree_number: '8',
    title: 'Programa de bibliotecas escolares',
    version: 1,
    previous_decree_key: null,
    next_decree_key: null,
    law_external_id: '901',
    initiative_external_ids: ['100'],
    steps: [],
    is_vetoed: false,
    is_promulgated: false,
    is_awaiting_promulgation: false,
    is_confirmed_after_veto: false,
    first_step_at: null,
    last_step_at: null,
    ...overrides,
  };
}

function diploma(overrides: Partial<PathDiploma> = {}): PathDiploma {
  return {
    external_id: '901',
    type: 'Lei',
    number: '31',
    civil_year: 2026,
    title: 'Programa de bibliotecas escolares',
    is_published_dr: true,
    published_at: '2026-06-02',
    dr_url: 'https://diariodarepublica.pt/exemplo',
    dar_published_at: '2026-04-28',
    dar_number: '40',
    dar_url: 'https://debates.parlamento.pt/exemplo',
    decree_external_id: '900',
    decree_number: '8',
    decree_year: 2026,
    superseded_by_external_id: null,
    initiative_external_ids: ['100'],
    ...overrides,
  };
}

function sources(overrides: Partial<PathSources> = {}): PathSources {
  return {
    initiativeIds: ['100'],
    initiatives: [initiative()],
    petitions: [],
    agenda: [],
    decrees: [],
    diplomas: [],
    ...overrides,
  };
}

const kinds = (group: { steps: { kind: string }[] }) => group.steps.map((step) => step.kind);

describe('buildProposalPath', () => {
  it('merges every record of one initiative into one chronological list', () => {
    const [group] = buildProposalPath(
      sources({
        initiatives: [initiative({ votes: [vote()] })],
        petitions: [petition()],
        decrees: [
          decree({
            steps: [
              decreeStep({ kind: 'sent', date: '2026-05-04' }),
              decreeStep({ kind: 'promulgated', phase: 'Promulgação', date: '2026-05-20' }),
            ],
          }),
        ],
        diplomas: [diploma()],
      }),
      { today: TODAY }
    );

    expect(group?.steps.map((step) => [step.kind, step.date])).toEqual([
      ['petition', '2025-11-03'],
      ['entry', '2026-01-15'],
      ['vote', '2026-02-20'],
      ['publication', '2026-04-28'],
      ['decree', '2026-05-04'],
      ['decree', '2026-05-20'],
      ['publication', '2026-06-02'],
    ]);
    expect(group?.onlyEntry).toBe(false);
  });

  it('links each step to its own page', () => {
    const [group] = buildProposalPath(
      sources({
        initiatives: [initiative({ votes: [vote()] })],
        petitions: [petition()],
        diplomas: [diploma()],
      }),
      { today: TODAY }
    );
    expect(group?.steps.map((step) => step.to)).toEqual([
      '/peticoes/500',
      '/initiatives/100/details',
      '/votacoes/V-1',
      '/diplomas/900',
      '/diplomas/901',
    ]);
  });

  it('orders steps of the same day by kind and keeps the order of the record within a kind', () => {
    const [group] = buildProposalPath(
      sources({
        initiatives: [
          initiative({
            submitted_at: '2026-02-20',
            votes: [
              vote({ external_id: 'V-1', voted_at: '2026-02-20' }),
              vote({ external_id: 'V-2', voted_at: '2026-02-20', result: 'rejected' }),
            ],
          }),
        ],
        petitions: [petition({ entered_at: '2026-02-20' })],
        decrees: [
          decree({
            decree_external_id: null,
            law_external_id: null,
            steps: [
              decreeStep({ kind: 'veto_received', phase: 'Veto', date: '2026-02-20' }),
              decreeStep({ kind: 'veto_read', phase: 'Leitura do veto', date: '2026-02-20' }),
            ],
          }),
        ],
      }),
      { today: TODAY }
    );

    expect(group?.steps.map((step) => step.key)).toEqual([
      'petition-500',
      'entry-100',
      'vote-V-1',
      'vote-V-2',
      'decree-900-0',
      'decree-900-1',
    ]);
    expect(group?.steps.map((step) => step.daysSincePrevious)).toEqual([null, 0, 0, 0, 0, 0]);
  });

  it('counts the days between one dated step and the next', () => {
    const [group] = buildProposalPath(
      sources({
        initiatives: [initiative({ votes: [vote({ voted_at: '2026-02-20T15:00:00Z' })] })],
      }),
      { today: TODAY }
    );
    expect(group?.steps.map((step) => step.daysSincePrevious)).toEqual([null, 36]);
  });

  it('keeps a step whose date is missing, without a date and without an interval', () => {
    const [group] = buildProposalPath(
      sources({
        initiatives: [initiative({ submitted_at: null, votes: [vote()] })],
        petitions: [petition({ entered_at: null })],
        diplomas: [diploma({ published_at: null, dar_published_at: null })],
      }),
      { today: TODAY }
    );

    // The petition that gave rise to it, then the entry, even undated; anything else undated closes the path.
    expect(group?.steps.map((step) => [step.kind, step.date])).toEqual([
      ['petition', null],
      ['entry', null],
      ['vote', '2026-02-20'],
      ['publication', null],
    ]);
    expect(group?.steps.every((step) => step.daysSincePrevious === null)).toBe(true);
  });

  it('keeps the petition before an entry that has no date', () => {
    const [group] = buildProposalPath(
      sources({
        initiatives: [initiative({ submitted_at: null, votes: [vote()] })],
        petitions: [petition({ entered_at: '2025-11-03' })],
      }),
      { today: TODAY }
    );
    expect(group?.steps.map((step) => [step.kind, step.date])).toEqual([
      ['petition', '2025-11-03'],
      ['entry', null],
      ['vote', '2026-02-20'],
    ]);
  });

  it('orders a dated petition and a dated entry by their dates, as the record has them', () => {
    const [group] = buildProposalPath(
      sources({
        initiatives: [initiative({ submitted_at: '2026-01-15', votes: [] })],
        petitions: [petition({ entered_at: '2026-01-20' })],
      }),
      { today: TODAY }
    );
    expect(group?.steps.map((step) => step.kind)).toEqual(['entry', 'petition']);
  });

  it('names a diploma with no publication date instead of leaving it out', () => {
    const [group] = buildProposalPath(
      sources({
        diplomas: [diploma({ is_published_dr: false, published_at: null, dar_published_at: null })],
      }),
      { today: TODAY }
    );
    const step = group?.steps[group.steps.length - 1];
    expect(step?.label).toBe('Diploma aprovado');
    expect(step?.details).toContain('Data de publicação: sem dados.');
    expect(step?.to).toBe('/diplomas/901');
  });

  it('says when nothing beyond the entry is on record, and draws no next step', () => {
    const [group] = buildProposalPath(sources(), { today: TODAY });
    expect(kinds(group as never)).toEqual(['entry']);
    expect(group?.onlyEntry).toBe(true);
  });

  it('gives each initiative its own list, in the order of the official record', () => {
    const groups = buildProposalPath(
      sources({
        initiativeIds: ['200', '100', '300', '200'],
        initiatives: [
          initiative({ votes: [vote()] }),
          initiative({
            external_id: '200',
            title: 'Altera o regime das bibliotecas',
            votes: [vote({ external_id: 'V-9', result: 'rejected' })],
          }),
        ],
        refs: [
          { initiative_external_id: '300', initiative_number: '7/XVII', initiative_type: 'P' },
        ],
        petitions: [petition({ originated_initiative_external_ids: ['100', '200'] })],
        diplomas: [diploma({ initiative_external_ids: ['100', '200', '300'] })],
      }),
      { today: TODAY }
    );

    expect(groups.map((group) => group.key)).toEqual(['200', '100', '300']);
    expect(groups[0]?.steps.find((step) => step.kind === 'vote')?.to).toBe('/votacoes/V-9');
    expect(groups[1]?.steps.find((step) => step.kind === 'vote')?.to).toBe('/votacoes/V-1');
    // The petition and the diploma belong to both, so both lists show them.
    for (const group of groups.slice(0, 2)) {
      expect(kinds(group)).toEqual(['petition', 'entry', 'vote', 'publication', 'publication']);
    }
  });

  it('names an initiative we do not hold from the record that cites it, without an entry step', () => {
    const groups = buildProposalPath(
      sources({
        initiativeIds: ['300'],
        initiatives: [],
        refs: [
          { initiative_external_id: '300', initiative_number: '7/XVII', initiative_type: 'P' },
        ],
        diplomas: [diploma({ initiative_external_ids: ['300'] })],
      }),
      { today: TODAY }
    );
    expect(groups[0]?.initiative).toMatchObject({
      known: false,
      title: 'Proposta de Lei n.º 7/XVII (ID 300)',
    });
    expect(kinds(groups[0] as never)).toEqual(['publication', 'publication']);
  });

  it('shows a scheduled item, and a past plenary item only when no vote covers that day', () => {
    const [group] = buildProposalPath(
      sources({
        initiatives: [initiative({ votes: [vote({ voted_at: '2026-02-20' })] })],
        agenda: [
          agendaEvent({ external_id: 1, event_date: '2026-02-18' }),
          agendaEvent({ external_id: 2, event_date: '2026-02-20' }),
          agendaEvent({ external_id: 3, event_date: '2026-03-01', event_type: 'committee' }),
          agendaEvent({
            external_id: 4,
            event_date: '2026-06-10',
            event_type: 'committee',
            committee: 'Comissão de Educação e Ciência',
          }),
          agendaEvent({ external_id: 5, event_date: '2026-07-01' }),
        ],
      }),
      { today: TODAY }
    );

    const agenda = group?.steps.filter((step) => step.kind === 'agenda') ?? [];
    expect(agenda.map((step) => [step.key, step.upcoming, step.to])).toEqual([
      ['agenda-1', false, undefined],
      ['agenda-4', true, '/agenda'],
      ['agenda-5', true, '/agenda'],
    ]);
    expect(agenda[0]?.label).toBe('Esteve na agenda de uma reunião plenária');
    expect(agenda[1]?.label).toBe('Agendada em comissão');
    expect(agenda[2]?.label).toBe('Agendada para reunião plenária');
    // A date that has not come yet is not measured against the last step.
    expect(agenda[1]?.daysSincePrevious).toBeNull();
  });

  it('shows once a publication that the decree and the diploma both record on the same day', () => {
    const [group] = buildProposalPath(
      sources({
        decrees: [
          decree({
            steps: [
              decreeStep({
                kind: 'decree_published',
                phase: 'Publicação do decreto',
                date: '2026-04-28',
                url: 'https://debates.parlamento.pt/decreto',
              }),
              decreeStep({ kind: 'law_published', phase: 'Lei publicada', date: '2026-06-02' }),
            ],
          }),
        ],
        diplomas: [diploma()],
      }),
      { today: TODAY }
    );

    expect(group?.steps.map((step) => step.key)).toEqual(['entry-100', 'dar-900', 'dr-901']);
    // The official link of the step that was folded in is kept.
    expect(group?.steps[1]?.links.map((link) => link.href)).toEqual([
      'https://debates.parlamento.pt/exemplo',
      'https://debates.parlamento.pt/decreto',
    ]);
  });

  it('keeps both steps when the two records give different dates', () => {
    const [group] = buildProposalPath(
      sources({
        decrees: [
          decree({
            steps: [
              decreeStep({ kind: 'law_published', phase: 'Lei publicada', date: '2026-06-03' }),
            ],
          }),
        ],
        diplomas: [diploma({ dar_published_at: null })],
      }),
      { today: TODAY }
    );
    expect(group?.steps.map((step) => [step.key, step.date])).toEqual([
      ['entry-100', '2026-01-15'],
      ['dr-901', '2026-06-02'],
      ['decree-900-0', '2026-06-03'],
    ]);
  });

  it('marks the step of the page being read and does not link it', () => {
    const [group] = buildProposalPath(
      sources({ initiatives: [initiative({ votes: [vote()] })], diplomas: [diploma()] }),
      { today: TODAY, currentPath: '/votacoes/V-1' }
    );
    const current = group?.steps.filter((step) => step.current) ?? [];
    expect(current.map((step) => step.key)).toEqual(['vote-V-1']);
    expect(current[0]?.to).toBeUndefined();
    expect(group?.steps.find((step) => step.kind === 'entry')?.to).toBe('/initiatives/100/details');
  });

  it('marks one step only when two of them are the page being read', () => {
    const [group] = buildProposalPath(
      sources({ diplomas: [diploma({ decree_external_id: null })] }),
      { today: TODAY, currentPath: '/diplomas/901' }
    );
    const publications = group?.steps.filter((step) => step.kind === 'publication') ?? [];
    expect(publications.map((step) => [step.key, step.current, step.to])).toEqual([
      ['dar-901', false, undefined],
      ['dr-901', true, undefined],
    ]);
  });

  it('keeps apart the records the official file links to no initiative', () => {
    const groups = buildProposalPath(
      sources({
        initiativeIds: [],
        initiatives: [],
        decrees: [decree({ initiative_external_ids: [], steps: [decreeStep({})] })],
        diplomas: [diploma({ type: 'Deliberação', initiative_external_ids: [] })],
      }),
      { today: TODAY }
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]?.initiative).toBeNull();
    expect(groups[0]?.decrees).toHaveLength(1);
    expect(kinds(groups[0] as never)).toEqual(['publication', 'decree', 'publication']);
  });

  it('returns no list at all when there is no initiative and no loose record', () => {
    expect(
      buildProposalPath(sources({ initiativeIds: [], initiatives: [] }), { today: TODAY })
    ).toEqual([]);
  });
});
