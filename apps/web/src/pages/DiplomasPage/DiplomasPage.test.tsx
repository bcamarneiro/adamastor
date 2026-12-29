import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiplomaListItem, DiplomaSummary } from '@/services/diplomas';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { DiplomasPage } from './DiplomasPage';

const mockSummary = vi.hoisted(() => ({
  data: null as DiplomaSummary | null | undefined,
  isLoading: false,
}));

const mockList = vi.hoisted(() => ({
  items: [] as DiplomaListItem[],
  totalCount: null as number | null,
  unavailable: false,
  isLoading: false,
  error: null as Error | null,
  hasNextPage: false,
  fetchNextPage: vi.fn(),
  isFetchingNextPage: false,
  refetch: vi.fn(),
}));

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/services/diplomas', async () => {
  const helpers = await import('@/services/diplomas/diplomas');
  return {
    ...helpers,
    useDiplomasSummary: () => ({
      data: mockSummary.data,
      isLoading: mockSummary.isLoading,
    }),
    useDiplomasList: () => ({
      data: {
        pages: [
          {
            items: mockList.items,
            totalCount: mockList.totalCount,
            unavailable: mockList.unavailable,
          },
        ],
      },
      isLoading: mockList.isLoading,
      error: mockList.error,
      hasNextPage: mockList.hasNextPage,
      fetchNextPage: mockList.fetchNextPage,
      isFetchingNextPage: mockList.isFetchingNextPage,
      refetch: mockList.refetch,
    }),
  };
});

const SAMPLE_SUMMARY: DiplomaSummary = {
  legislature: 17,
  total_canonical: 556,
  total_raw: 1074,
  superseded_count: 518,
  published_dr_count: 515,
  not_published_dr_count: 7,
  deliberacoes_count: 34,
  by_type: [
    { type: 'Resolução da Assembleia da República', count: 398, published_dr: 398 },
    { type: 'Lei', count: 114, published_dr: 114 },
    { type: 'Deliberação', count: 34, published_dr: 0 },
    { type: 'Decreto da Assembleia da República', count: 5, published_dr: 0 },
    { type: 'Lei Orgânica', count: 3, published_dr: 3 },
    { type: 'Resolução', count: 2, published_dr: 0 },
  ],
  available_years: [2026, 2025],
  median_days_vote_to_dr: 24,
  median_sample_count: 280,
  last_synced_at: '2026-12-29T07:00:00.000Z',
};

const SAMPLE_ITEM: DiplomaListItem = {
  external_id: '125303',
  type: 'Lei',
  type_code: 'L',
  number: '5-A',
  civil_year: 2026,
  session: 1,
  legislature: 17,
  title: 'Registo de Transparência da Representação de Interesses',
  text_url: 'https://app.parlamento.pt/doc.pdf',
  is_published_dr: true,
  published_at: '2026-01-28',
  dr_number: '19',
  dr_type: 'DR I série',
  dr_url: 'http://data.dre.pt/eli/diario/1/19/2026/0/pt/html',
  dar_published_at: '2026-01-08',
  dar_number: '122',
  dar_url: 'https://debates.parlamento.pt/dar',
  decree_external_id: '125270',
  decree_number: '34',
  decree_year: 2026,
  activity_date: '2026-01-28',
};

function renderPage(initialEntry = '/diplomas') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <DiplomasPage />
    </MemoryRouter>
  );
}

describe('DiplomasPage', () => {
  beforeEach(() => {
    mockSummary.data = SAMPLE_SUMMARY;
    mockSummary.isLoading = false;
    mockList.items = [SAMPLE_ITEM];
    mockList.totalCount = 1;
    mockList.unavailable = false;
    mockList.isLoading = false;
    mockList.error = null;
    mockList.hasNextPage = false;
    mockList.fetchNextPage = vi.fn();
    mockList.isFetchingNextPage = false;
    mockList.refetch = vi.fn();
  });

  it('renders facts block (7 without DR excluding 34 Deliberações), official numbers, counting rules, and no score language', () => {
    const { container } = renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Do voto à lei' })).toBeInTheDocument();
    expect(screen.getByTestId('diplomas-total')).toHaveTextContent('556');
    expect(screen.getByTestId('diplomas-published-dr')).toHaveTextContent('515');
    expect(screen.getByTestId('diplomas-not-published-dr')).toHaveTextContent('7');
    expect(screen.getByTestId('diplomas-median-days')).toHaveTextContent('24 dias');
    expect(screen.getByText(/Calculada em 280 diplomas/)).toBeInTheDocument();
    expect(screen.getByText(/Exclui 34 deliberações internas/)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/aguardam promulgação/i);

    // Official source and counting rules
    expect(screen.getByRole('heading', { name: 'Como contamos' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Diplomas Aprovados no parlamento.pt' })
    ).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/Cidadania/Paginas/DADiplomasAprovados.aspx'
    );

    // Row legal number includes Numero2 suffix
    expect(screen.getByText('Lei n.º 5-A/2026')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Registo de Transparência da Representação de Interesses' })
    ).toHaveAttribute('href', '/diplomas/125303');
    expect(screen.getByRole('link', { name: /^Texto oficial/ })).toHaveAttribute(
      'href',
      'https://app.parlamento.pt/doc.pdf'
    );
    expect(screen.getByRole('link', { name: /^Diário da República/ })).toHaveAttribute(
      'href',
      'http://data.dre.pt/eli/diario/1/19/2026/0/pt/html'
    );

    expectNoScoreLanguage(container.textContent);
  });

  it('shows «sem dados» instead of zeros when summary or tables are missing/empty', () => {
    mockSummary.data = null;
    mockList.items = [];
    mockList.totalCount = null;
    mockList.unavailable = true;

    renderPage();

    expect(screen.getByTestId('diplomas-total')).toHaveTextContent('sem dados');
    expect(screen.getByTestId('diplomas-published-dr')).toHaveTextContent('sem dados');
    expect(screen.getByTestId('diplomas-not-published-dr')).toHaveTextContent('sem dados');
    expect(screen.getByTestId('diplomas-median-days')).toHaveTextContent('sem dados');
    expect(screen.getByText(/Ainda não há diplomas carregados/)).toBeInTheDocument();
  });

  it('shows «sem dados» for the median when sample count is 0', () => {
    mockSummary.data = {
      ...SAMPLE_SUMMARY,
      median_days_vote_to_dr: null,
      median_sample_count: 0,
    };

    renderPage();

    expect(screen.getByTestId('diplomas-median-days')).toHaveTextContent('sem dados');
  });

  it('toggles filter aria-pressed states cleanly', () => {
    renderPage();

    const leiButton = screen.getByRole('button', { name: 'Lei' });
    expect(leiButton).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(leiButton);
    expect(leiButton).toHaveAttribute('aria-pressed', 'true');

    const unpublishedButton = screen.getByRole('button', { name: 'Sem publicação em DR' });
    fireEvent.click(unpublishedButton);
    expect(unpublishedButton).toHaveAttribute('aria-pressed', 'true');
  });
});
