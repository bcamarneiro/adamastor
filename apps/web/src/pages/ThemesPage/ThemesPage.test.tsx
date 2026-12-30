import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OTHER_THEME, OTHER_THEME_NAME, THEMES } from 'shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { summariseThemeCounts } from '@/services/themes/themes';
import { ThemesPage } from './ThemesPage';

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));

const mockUseThemeCounts = vi.fn();

vi.mock('@/services/themes/useThemes', () => ({
  useThemeCounts: () => mockUseThemeCounts(),
}));

const counts = (theme: string, initiatives: number, votes: number) => ({
  theme,
  legislature: 17,
  initiatives,
  votes,
  diplomas: 0,
  petitions: 3,
  questions: 7,
  classified_at: '2026-12-30T07:00:00Z',
});

const summary = summariseThemeCounts([
  counts('habitacao', 103, 90),
  counts('saude', 290, 1),
  counts(OTHER_THEME, 232, 220),
]);

function renderPage() {
  return render(
    <MemoryRouter>
      <ThemesPage />
    </MemoryRouter>
  );
}

describe('ThemesPage', () => {
  beforeEach(() => {
    mockUseThemeCounts.mockReturnValue({
      data: summary,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('lists every theme alphabetically, with the catch-all last', () => {
    renderPage();

    const names = screen
      .getAllByTestId('theme-row')
      .map((item) => within(item).getByRole('heading', { level: 3 }).textContent);
    expect(names).toEqual([...THEMES.map((theme) => theme.name), OTHER_THEME_NAME]);
    expect(screen.getByText(/Por ordem alfabética/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Habitação' })).toHaveAttribute(
      'href',
      '/temas/habitacao'
    );
  });

  it('ends without a generic list of other pages', () => {
    renderPage();

    expect(screen.queryByText('Ver também')).toBeNull();
  });

  it('shows the counts with their scope, date and source', () => {
    renderPage();

    const housing = screen
      .getAllByTestId('theme-row')
      .find((item) => within(item).queryByRole('link', { name: 'Habitação' })) as HTMLElement;
    expect(within(housing).getByTestId('theme-count-initiatives')).toHaveTextContent('103');
    expect(within(housing).getByTestId('theme-count-votes')).toHaveTextContent('90');
    // No theme has a published diploma in this sample: unknown, not zero.
    expect(within(housing).getByTestId('theme-count-diplomas')).toHaveTextContent('sem dados');
    // A theme without a row has a real zero for the kinds that have data.
    const culture = screen
      .getAllByTestId('theme-row')
      .find((item) =>
        within(item).queryByRole('link', { name: 'Cultura, juventude e desporto' })
      ) as HTMLElement;
    expect(within(culture).getByTestId('theme-count-initiatives')).toHaveTextContent('0');

    expect(screen.getByText(/Temas calculados a 30 de dezembro de 2026/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /parlamento\.pt \(Dados Abertos\)/ })).toHaveAttribute(
      'href',
      expect.stringContaining('parlamento.pt')
    );
  });

  it('says "sem dados", never zero, when nothing was classified', () => {
    mockUseThemeCounts.mockReturnValue({
      data: null,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderPage();

    expect(screen.getByTestId('themes-no-data')).toHaveTextContent('Sem dados de temas');
    expect(screen.getAllByTestId('theme-row')).toHaveLength(THEMES.length + 1);
    for (const figure of screen.getAllByTestId(/^theme-count-/)) {
      expect(figure).toHaveTextContent('sem dados');
    }
    expect(screen.getByText(/Temas calculados a sem dados/)).toBeInTheDocument();
  });

  it('has no party, ranking or score on the page', () => {
    const { container } = renderPage();

    expect(container.textContent).not.toMatch(/ranking|pontuação|classificação geral|mais ativ/i);
    expect(screen.getByRole('link', { name: /Ver a tabela completa/ })).toHaveAttribute(
      'href',
      '/metodologia#temas'
    );
  });
});
