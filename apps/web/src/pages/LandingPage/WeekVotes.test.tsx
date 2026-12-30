import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoScoreLanguage } from '../../test/scoreLanguage';

const held = vi.fn();
vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/services/votes', () => ({
  useVotesHeldSince: (from: string, limit: number) => held(from, limit),
}));
vi.mock('@/services/freshness/useDataFreshness', () => ({
  useDataFreshness: () => ({ freshness: { lastSyncedAt: new Date('2026-12-29T07:00:00Z') } }),
}));

const { WeekVotes } = await import('./WeekVotes');

const vote = (n: number, result = 'approved') => ({
  external_id: `V-${n}`,
  initiative_id: String(n),
  session_number: 1,
  voted_at: '2026-12-28',
  result,
  is_unanimous: false,
  parties_favor: ['AAA'],
  parties_against: ['BBB'],
  parties_abstain: [],
  initiatives: { external_id: String(n), number: '1', type: 'Projeto de Lei', title: `Texto ${n}` },
});
const loaded = (votes: unknown[], count: number | null = votes.length) =>
  held.mockReturnValue({ data: { votes, count }, isLoading: false, error: null });
const show = () =>
  render(
    <MemoryRouter>
      <WeekVotes />
    </MemoryRouter>
  );

describe('WeekVotes', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-30T12:00:00Z'));
    loaded([]);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks for five votes held in the seven days before today in Lisbon', () => {
    show();
    expect(held).toHaveBeenCalledWith('2026-12-23', 5);
    expect(screen.getByText(/Votações de 23 de dez a 30 de dez/)).toBeInTheDocument();
  });

  it('shows the plain result and each group, and says the votes are not by circle', () => {
    loaded([vote(1), vote(2, 'rejected')], 2);
    const { container } = show();
    expect(screen.getByRole('link', { name: 'Texto 1' })).toHaveAttribute('href', '/votacoes/V-1');
    expect(screen.getByText('Aprovado')).toBeInTheDocument();
    expect(screen.getByText('Rejeitado')).toBeInTheDocument();
    expect(
      screen.getByText(/registado por grupo parlamentar, não por deputado nem por círculo/)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver todas as votações' })).toHaveAttribute(
      'href',
      '/votacoes'
    );
    expect(container.textContent).not.toMatch(/mais recentes de/);
    expectNoScoreLanguage(container.textContent ?? '');
  });

  it('says how many there are when only the first five are shown', () => {
    loaded(
      [1, 2, 3, 4, 5].map((n) => vote(n)),
      23
    );
    show();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(5);
    expect(screen.getByText(/Aqui estão as 5 mais recentes de 23\./)).toBeInTheDocument();
  });

  it('a week without votes is stated as such, with the date of the data, never as a zero', () => {
    const { container } = show();
    expect(screen.getByText(/^Sem votações registadas neste período\./)).toHaveTextContent(
      'Os dados foram atualizados a'
    );
    expect(container.textContent).not.toMatch(/\b0 vota/);
  });

  it('offers to try again when the request fails', () => {
    held.mockReturnValue({ data: undefined, isLoading: false, error: new Error('rede') });
    show();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as votações desta semana.'
    );
    expect(screen.queryByText(/Sem votações registadas/)).toBeNull();
  });
});
