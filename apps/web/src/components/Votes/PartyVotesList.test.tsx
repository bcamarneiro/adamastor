import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { PartyVote } from '@/services/votes/votes';
import { PartyVotesList } from './PartyVotesList';

const mockVotes = vi.hoisted(() => ({ current: [] as PartyVote[] }));

vi.mock('@/services/votes', () => ({
  usePartyRecentVotes: () => ({
    data: mockVotes.current,
    isLoading: false,
    error: null,
  }),
}));

describe('PartyVotesList', () => {
  it('links each recent vote to its own page and to parlamento.pt', () => {
    mockVotes.current = [
      {
        external_id: 'V-301',
        initiative_id: 'init-301',
        session_number: 12,
        voted_at: '2026-04-01',
        result: 'approved',
        is_unanimous: false,
        parties_favor: ['PS', 'PSD'],
        parties_against: ['CH'],
        parties_abstain: [],
        initiatives: {
          external_id: 'INI-301',
          number: '45/XVII',
          type: 'Projeto de Resolução',
          title: 'Reforço dos cuidados primários de saúde',
        },
      },
    ];

    render(
      <MemoryRouter>
        <PartyVotesList partyAcronym="PS" />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('link', { name: 'Reforço dos cuidados primários de saúde' })
    ).toHaveAttribute('href', '/votacoes/V-301');
    expect(screen.getByRole('link', { name: 'Ver no parlamento.pt' })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=INI-301'
    );
  });
});
