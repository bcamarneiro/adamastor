import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { PartiesPage } from './PartiesPage';

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null, SEO_CONFIGS: { parties: {} } }));
vi.mock('@/components/LegislatureBadge', () => ({ LegislatureBadge: () => null }));
vi.mock('@/components/Parties', () => ({ PartyCard: () => null }));
vi.mock('@/services/parties', () => ({
  usePartyStats: () => ({ data: [], isLoading: false, error: null }),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <PartiesPage />
    </MemoryRouter>
  );
}

describe('PartiesPage — textos em português', () => {
  it('diz por que ordem aparecem os partidos', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Partidos', level: 2 })).toBeTruthy();
    expect(screen.getByTestId('list-order').textContent).toBe(
      'Por número de deputados; em caso de igualdade, por ordem alfabética.'
    );
    expect(screen.queryByText(/numero de deputados/)).toBeNull();
  });

  it('não mostra médias de pontos nem a palavra ranking', () => {
    const { container } = renderPage();

    expectNoScoreLanguage(container.textContent);
    expect(screen.queryByText(/Média Global/)).toBeNull();
  });
});
