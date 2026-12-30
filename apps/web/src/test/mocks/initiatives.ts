import type { InitiativeAuthor, InitiativeRecord, InitiativeVote } from '@/services/initiatives';

export function createMockInitiativeVote(overrides: Partial<InitiativeVote> = {}): InitiativeVote {
  return {
    id: 'vote-uuid-1',
    external_id: 'vote-ext-1',
    session_number: 42,
    voted_at: '2026-02-15',
    result: 'approved',
    is_unanimous: false,
    parties_favor: ['PSD', 'PS'],
    parties_against: ['CH'],
    parties_abstain: ['IL'],
    ...overrides,
  };
}

export function createMockInitiativeAuthor(
  overrides: Partial<InitiativeAuthor> = {}
): InitiativeAuthor {
  return {
    id: 'dep-uuid-1',
    name: 'Maria Teresa Oliveira Costa',
    short_name: 'Maria Costa',
    party_acronym: 'PS',
    party_color: '#FF66B2',
    ...overrides,
  };
}

export function createMockInitiative(overrides: Partial<InitiativeRecord> = {}): InitiativeRecord {
  return {
    id: 'ini-uuid-1',
    external_id: '314501',
    title: 'Alteração ao regime fiscal das pequenas empresas',
    number: '123',
    type: 'Projeto de Lei',
    type_desc: null,
    status: 'Baixa comissão especialidade',
    submitted_at: '2026-01-15',
    legislature: 17,
    source_url: null,
    party_votes: [],
    ...overrides,
  };
}

export function createInitiativeWithVotes(
  overrides: Partial<InitiativeRecord> = {}
): InitiativeRecord {
  return createMockInitiative({
    id: 'ini-uuid-voted',
    external_id: '314599',
    title: 'Proteção de dados pessoais na administração pública',
    number: '456',
    type: 'Proposta de Lei',
    status: 'Votação final global',
    submitted_at: '2026-02-01',
    party_votes: [
      createMockInitiativeVote({
        id: 'vote-uuid-2',
        session_number: 50,
        voted_at: '2026-03-10',
        result: 'approved',
        is_unanimous: true,
        parties_favor: ['PSD', 'PS', 'CH', 'IL'],
        parties_against: [],
        parties_abstain: [],
      }),
    ],
    ...overrides,
  });
}

export function createInitiativesList(count = 5): InitiativeRecord[] {
  const types = ['Projeto de Lei', 'Proposta de Lei', 'Projeto de Resolução'];
  const statuses = ['Anúncio', 'Baixa comissão especialidade', 'Votação na generalidade'];

  return Array.from({ length: count }, (_, index) => {
    const day = String(Math.max(1, 28 - (index % 28))).padStart(2, '0');
    return createMockInitiative({
      id: `ini-uuid-${index + 1}`,
      external_id: String(315000 + index + 1),
      title: `Iniciativa legislativa de teste ${index + 1}`,
      number: String(100 + index),
      type: types[index % types.length],
      status: statuses[index % statuses.length],
      submitted_at: `2026-03-${day}`,
      party_votes: index % 2 === 0 ? [createMockInitiativeVote({ id: `vote-${index + 1}` })] : [],
    });
  });
}
