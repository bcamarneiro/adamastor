import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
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
  it('mostra o cabeçalho do ranking com acentos', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: /Ranking por Pontuação Média/ })).toBeTruthy();
  });

  it('não mostra a forma sem acento', () => {
    renderPage();

    expect(screen.queryByText(/Pontuacao Media/)).toBeNull();
    expect(screen.queryByText(/Media Global/)).toBeNull();
  });
});
