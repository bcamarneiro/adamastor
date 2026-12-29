import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { VotesPage } from './VotesPage';

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/services/votes/useRecentVotes', () => ({
  useRecentVotes: () => ({
    data: { pages: [[]] },
    isLoading: false,
    error: null,
    hasNextPage: false,
    fetchNextPage: vi.fn(),
    isFetchingNextPage: false,
  }),
  useVoteParties: () => ({ data: ['AD', 'PS'] }),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <VotesPage />
    </MemoryRouter>
  );
}

const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('VotesPage — filtros dizem qual está escolhido', () => {
  it('marca «Todos» e «Qualquer resultado» como escolhidos quando não há filtro', () => {
    renderPage();

    expect(pressed('Todos')).toBe('true');
    expect(pressed('Qualquer resultado')).toBe('true');
    expect(pressed('Aprovado')).toBe('false');
  });

  it('passa a marca ao filtro de resultado escolhido', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Aprovado' }));

    expect(pressed('Aprovado')).toBe('true');
    expect(pressed('Qualquer resultado')).toBe('false');
  });

  it('passa a marca ao partido escolhido e tira-a de «Todos»', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'PS' }));

    expect(pressed('PS')).toBe('true');
    expect(pressed('Todos')).toBe('false');
  });

  it('liga à página «E tu, como votavas?»', () => {
    renderPage();

    expect(screen.getByRole('link', { name: 'E tu, como votavas?' })).toHaveAttribute(
      'href',
      '/como-votavas'
    );
  });
});
