import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/districts', () => ({
  useDistrictStats: vi.fn(),
}));

vi.mock('@/components/Districts', () => ({
  DistrictCard: () => null,
  PortugalMap: () => null,
}));

vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/LegislatureBadge', () => ({ LegislatureBadge: () => null }));
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));

import { useDistrictStats } from '@/services/districts';
import { DistrictsPage } from './DistrictsPage';

describe('DistrictsPage', () => {
  beforeEach(() => {
    vi.mocked(useDistrictStats).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useDistrictStats>);
  });

  it('mostra o título do ranking com acentos', () => {
    render(
      <MemoryRouter>
        <DistrictsPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Ranking por Pontuação Média/ })).toBeTruthy();
    expect(screen.queryByText(/Pontuacao Media/)).toBeNull();
  });

  it('mostra «Média Global» com acento no cartão de estatísticas', () => {
    render(
      <MemoryRouter>
        <DistrictsPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Média Global')).toBeTruthy();
    expect(screen.queryByText('Media Global')).toBeNull();
  });
});
