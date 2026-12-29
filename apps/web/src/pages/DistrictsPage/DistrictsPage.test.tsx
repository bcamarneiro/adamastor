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
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { DistrictsPage } from './DistrictsPage';

describe('DistrictsPage', () => {
  beforeEach(() => {
    vi.mocked(useDistrictStats).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useDistrictStats>);
  });

  it('diz que a lista está por ordem alfabética', () => {
    render(
      <MemoryRouter>
        <DistrictsPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Círculos eleitorais' })).toBeTruthy();
    expect(screen.getByTestId('list-order').textContent).toBe('Por ordem alfabética.');
    expect(screen.queryByText(/Circulos eleitorais/)).toBeNull();
  });

  it('não mostra médias de pontos nem a palavra ranking', () => {
    const { container } = render(
      <MemoryRouter>
        <DistrictsPage />
      </MemoryRouter>
    );

    expectNoScoreLanguage(container.textContent);
    expect(screen.queryByText('Média Global')).toBeNull();
  });
});
