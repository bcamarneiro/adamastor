import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../../test/memoryStorage';

vi.stubGlobal('localStorage', memoryStorage());
const newVotes = vi.fn();
vi.mock('@/services/votes', () => ({ useNewVotes: () => newVotes() }));
vi.mock('@/services/freshness/useDataFreshness', () => ({
  useDataFreshness: () => ({ freshness: { lastSyncedAt: new Date('2026-12-29T07:00:00Z') } }),
}));

const { SinceLastVisit } = await import('./SinceLastVisit');
const { useVisitStore } = await import('@/services/visit/visit');
const { useTopics } = await import('@/services/topics/topics');

const SINCE = '2026-12-20T14:32:00.000Z';
const vote = (n: number, title: string) => ({
  external_id: `V-${n}`,
  initiative_id: String(n),
  session_number: 1,
  voted_at: '2026-12-19',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['PS', 'PSD'],
  parties_against: ['CH'],
  parties_abstain: [],
  initiatives: { external_id: String(n), number: '1', type: 'Projeto de Lei', title },
});
const loaded = (votes: unknown[], count = votes.length) =>
  newVotes.mockReturnValue({ data: { votes, count }, isLoading: false, error: null });
const show = () =>
  render(
    <MemoryRouter>
      <SinceLastVisit />
    </MemoryRouter>
  );

describe('SinceLastVisit', () => {
  beforeEach(() => {
    useVisitStore.setState({ since: SINCE });
    useTopics.setState({ topics: [] });
    loaded([]);
  });

  it('shows nothing on a first visit', () => {
    useVisitStore.setState({ since: null });
    newVotes.mockReturnValue({ data: undefined, isLoading: false, error: null });
    expect(show().container).toBeEmptyDOMElement();
  });

  it('shows the last three, how each group voted, and links to all of them', () => {
    loaded([1, 2, 3, 4].map((n) => vote(n, `Proposta ${n}`)));
    show();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'Proposta 1' })).toHaveAttribute(
      'href',
      '/votacoes/V-1'
    );
    expect(screen.getAllByText('PS, PSD')).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'Ver as 4 votações novas' })).toHaveAttribute(
      'href',
      `/votacoes?desde=${encodeURIComponent(SINCE)}`
    );
  });

  it('says when there is nothing new and how old the data is', () => {
    show();
    expect(screen.getByText(/Nenhuma votação nova\..*29 de dezembro de 2026/)).toBeInTheDocument();
  });

  it('counts by topic, and stops following without losing the focus', () => {
    useTopics.setState({ topics: ['saude', 'pescas'] });
    loaded([vote(1, 'Lei da Saúde'), vote(2, 'Outra')]);
    show();
    expect(screen.getByRole('link', { name: /saude.*1 votação nova/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /pescas.*nada de novo/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Deixar de seguir «pescas»' }));
    expect(screen.queryByText('pescas')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Temas que segues' })).toHaveFocus();
  });

  it('gives no count by topic when some votes did not come', () => {
    useTopics.setState({ topics: ['saude'] });
    loaded([vote(1, 'Lei da Saúde')], 1200);
    show();
    expect(screen.getByRole('link', { name: 'saude' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver as 1200 votações novas' })).toBeInTheDocument();
  });
});
