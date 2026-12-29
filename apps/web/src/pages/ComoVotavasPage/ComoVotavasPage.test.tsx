import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COMO_VOTAVAS_STORAGE_KEY, voteKey } from '@/services/comoVotavas';
import type { PartyVote } from '@/services/votes/votes';
import { memoryStorage } from '@/test/memoryStorage';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import { ComoVotavasPage } from './ComoVotavasPage';

const MOCK_PROPOSALS: PartyVote[] = [
  {
    external_id: 'V-init-1',
    initiative_id: 'init-1',
    session_number: 10,
    voted_at: '2026-06-20',
    result: 'approved',
    is_unanimous: false,
    parties_favor: ['PSD', 'CDS-PP', 'IL'],
    parties_against: ['PS', 'BE', 'PCP'],
    parties_abstain: ['CH', 'L', 'PAN'],
    initiatives: {
      external_id: '10001',
      number: '101/XVII/1',
      type: 'Projeto de Lei',
      title: 'Reforça o acesso a consultas de saúde mental nos centros de saúde',
    },
  },
  {
    external_id: 'V-init-2',
    initiative_id: 'init-2',
    session_number: 11,
    voted_at: '2026-06-18',
    result: 'rejected',
    is_unanimous: false,
    parties_favor: ['BE', 'PCP', 'L'],
    parties_against: ['PSD', 'CDS-PP', 'CH', 'IL'],
    parties_abstain: ['PS', 'PAN'],
    initiatives: {
      external_id: '10002',
      number: '202/XVII/1',
      type: 'Projeto de Resolução',
      title: 'Recomenda medidas para transportes públicos ferroviários regionais',
    },
  },
];

let mockProposals: PartyVote[] = MOCK_PROPOSALS;

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/components/LegislatureBadge', () => ({ LegislatureBadge: () => null }));
vi.mock('@/components/DataFreshnessBanner', () => ({ DataFreshnessBanner: () => null }));
vi.mock('@/services/comoVotavas/useComoVotavasProposals', () => ({
  useComoVotavasProposals: () => ({
    data: mockProposals,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/como-votavas']}>
      <ComoVotavasPage />
    </MemoryRouter>
  );
}

describe('ComoVotavasPage', () => {
  beforeEach(() => {
    mockProposals = MOCK_PROPOSALS;
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('shows the proposal, official link, disclaimer and rule — with NO party positions or result in the DOM before answering', () => {
    const { container } = renderPage();

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Reforça o acesso a consultas de saúde mental nos centros de saúde',
      })
    ).toBeInTheDocument();
    expect(screen.getByText(/Projeto de Lei 101\/XVII\/1/)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Ver texto oficial no parlamento\.pt/ })
    ).toHaveAttribute('href', expect.stringContaining('BID=10001'));

    // Plain disclaimer and stated selection rule.
    expect(container.textContent).toContain('não é uma ferramenta de aconselhamento de voto');
    expect(container.textContent).toContain('título de uma proposta não conta o texto todo');
    expect(container.textContent).toContain('grupos parlamentares votam por muitos motivos');
    expect(container.textContent).toContain('deixando de fora as votações unânimes');

    // No party position or result may exist anywhere in the DOM before answering.
    const html = container.innerHTML;
    for (const leaked of ['Aprovado', 'Rejeitado', 'PSD', 'CDS-PP', 'PCP', 'PAN']) {
      expect(html).not.toContain(leaked);
    }
    expect(screen.queryByRole('heading', { name: 'Como votou o Parlamento' })).toBeNull();
  });

  it('reveals VoteOutcome after answering, moves focus to the revealed heading, and hides parties again on the next proposal', () => {
    const { container } = renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'A favor' }));

    const revealHeading = screen.getByRole('heading', {
      level: 3,
      name: 'Como votou o Parlamento',
    });
    expect(revealHeading).toHaveFocus();
    expect(screen.getByText('Aprovado')).toBeInTheDocument();
    expect(screen.getByText('PSD, CDS-PP, IL')).toBeInTheDocument();
    expect(screen.getByText('PS, BE, PCP')).toBeInTheDocument();
    expect(screen.getByText('CH, L, PAN')).toBeInTheDocument();

    // Advance to second proposal: focus moves to its heading and parties leave the DOM again.
    fireEvent.click(screen.getByRole('button', { name: 'Próxima proposta' }));

    const secondHeading = screen.getByRole('heading', {
      level: 2,
      name: 'Recomenda medidas para transportes públicos ferroviários regionais',
    });
    expect(secondHeading).toHaveFocus();
    expect(container.innerHTML).not.toContain('Rejeitado');
    expect(container.innerHTML).not.toContain('PSD');
    expect(container.innerHTML).not.toContain('PCP');
  });

  it('shows a plain summary list with no scores, percentages, or closest-party language, and erases answers on demand', () => {
    const { container } = renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Contra' }));
    fireEvent.click(screen.getByRole('button', { name: 'Próxima proposta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Saltar' }));

    // Reached summary after the second (last) proposal.
    const summaryHeading = screen.getByRole('heading', { level: 2, name: 'As tuas respostas' });
    expect(summaryHeading).toHaveFocus();

    // Only the answered proposal appears in the summary list, beside VoteOutcome.
    expect(
      screen.getByRole('heading', {
        level: 3,
        name: 'Reforça o acesso a consultas de saúde mental nos centros de saúde',
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', {
        level: 3,
        name: 'Recomenda medidas para transportes públicos ferroviários regionais',
      })
    ).toBeNull();
    expect(screen.getByText('PSD, CDS-PP, IL')).toBeInTheDocument();

    // Hard neutrality limits: no score language, no grade letter, no percentages or affinity words.
    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
    expect(container.textContent).not.toMatch(/%|afinidade|compatibilidade|mais pr[oó]ximo/i);

    // Persisted locally before erasing.
    expect(localStorage.getItem(COMO_VOTAVAS_STORAGE_KEY)).toContain(voteKey(MOCK_PROPOSALS[0]));

    // Erase button clears localStorage and returns to proposal 1 with nothing revealed.
    fireEvent.click(screen.getByRole('button', { name: 'Apagar as minhas respostas' }));
    expect(localStorage.getItem(COMO_VOTAVAS_STORAGE_KEY)).toBeNull();
    expect(
      screen.getByText('As tuas respostas foram apagadas deste navegador.')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Reforça o acesso a consultas de saúde mental nos centros de saúde',
      })
    ).toHaveFocus();
    expect(container.innerHTML).not.toContain('PSD');
  });
});
