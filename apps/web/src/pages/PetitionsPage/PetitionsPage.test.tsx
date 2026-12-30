import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PetitionFacts, PetitionListItem } from '@/services/petitions';
import { PetitionsPage } from './PetitionsPage';

// The themes of each row are read apart from the list; these tests are about the list.
vi.mock('@/services/themes/useThemes', () => ({
  useRowThemes: () => new Map<string, string[]>(),
  useThemeFilterReady: () => false,
}));
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/DataFreshnessBanner', () => ({ DataFreshnessBanner: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));

const mockUsePetitionsList = vi.fn();
const mockUsePetitionFacts = vi.fn();

vi.mock('@/services/petitions/usePetitions', () => ({
  usePetitionsList: (...args: unknown[]) => mockUsePetitionsList(...args),
  usePetitionFacts: () => mockUsePetitionFacts(),
}));

const sampleItems: PetitionListItem[] = [
  {
    id: 'p-1',
    external_id: '34251',
    number: '24',
    session: '1',
    legislature: 17,
    legislature_roman: 'XVII',
    subject: 'Apoio à habitação e proteção animal',
    status: 'Concluída',
    entered_at: '2025-07-16',
    signatures: 23349,
    initial_signatures: null,
    debate_at: '2026-12-18',
    archived_at: '2026-04-21',
  },
];

const sampleFacts: PetitionFacts = {
  total: 297,
  byStatus: [
    { status: 'Em apreciação', count: 56 },
    { status: 'Concluída', count: 171 },
  ],
  medianDaysToArchive: 54,
  archivedWithDatesCount: 213,
  years: [2026, 2025],
  latestUpdatedAt: '2026-12-29T07:00:00Z',
};

function renderPage(initialEntry = '/peticoes') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <PetitionsPage />
    </MemoryRouter>
  );
}

const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('PetitionsPage', () => {
  beforeEach(() => {
    mockUsePetitionsList.mockReturnValue({
      data: { pages: [sampleItems] },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    });
    mockUsePetitionFacts.mockReturnValue({
      data: {
        facts: sampleFacts,
        dataDate: '2026-12-29T07:00:00Z',
        unavailable: false,
      },
      isLoading: false,
    });
  });

  it('mostra o bloco de factos com âmbito, fonte e data dos dados', () => {
    renderPage();

    expect(screen.getByTestId('petitions-total')).toHaveTextContent('297');
    expect(screen.getByTestId('petitions-median-days')).toHaveTextContent('54 dias');
    expect(screen.getByText(/29 de dezembro de 2026/)).toBeInTheDocument();
    // The source is named with the numbers and again in «Como contamos».
    const sources = screen.getAllByRole('link', { name: /parlamento\.pt/i });
    expect(sources.length).toBeGreaterThan(0);
    for (const source of sources) {
      expect(source).toHaveAttribute(
        'href',
        'https://www.parlamento.pt/Cidadania/Paginas/DAPeticoes.aspx'
      );
    }
  });

  it('marca os filtros de estado e ano ativos e atualiza ao escolher', () => {
    renderPage();

    expect(pressed('Todos os estados')).toBe('true');
    expect(pressed('Todos os anos')).toBe('true');
    expect(pressed('Concluída')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: 'Concluída' }));
    expect(pressed('Concluída')).toBe('true');
    expect(pressed('Todos os estados')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: '2026' }));
    expect(pressed('2026')).toBe('true');
    expect(pressed('Todos os anos')).toBe('false');
  });

  it('mostra "sem dados" em vez de zero quando a tabela está vazia ou em falta', () => {
    mockUsePetitionsList.mockReturnValue({
      data: { pages: [[]] },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    });
    mockUsePetitionFacts.mockReturnValue({
      data: { facts: null, dataDate: null, unavailable: true },
      isLoading: false,
    });

    renderPage();

    expect(screen.getByTestId('petitions-total')).toHaveTextContent('sem dados');
    expect(screen.getByTestId('petitions-median-days')).toHaveTextContent('sem dados');
    expect(screen.getByText('Sem dados de petições de momento.')).toBeInTheDocument();
  });
});
