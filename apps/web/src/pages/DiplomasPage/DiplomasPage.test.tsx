import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiplomaListItem, DiplomaSummary } from '@/services/diplomas';
import {
  AWAITING_DECREE,
  DECREE_SUMMARY,
  UNIDENTIFIED_DECREE,
  VETOED_DECREE,
} from '@/test/mocks/decrees';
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

// The themes of each row are read apart from the list; these tests are about the list.
vi.mock('@/services/themes/useThemes', () => ({
  useRowThemes: () => new Map<string, string[]>(),
  useThemeFilterReady: () => false,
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

const mockDecrees = vi.hoisted(() => ({
  rows: [] as import('@/services/decrees').DecreeProcess[],
  summary: null as import('@/services/decrees').DecreeProcessSummary | null,
  totalCount: null as number | null,
  unavailable: false,
  lastFilter: null as string | null,
}));
vi.mock('@/services/decrees', async () => {
  const helpers = await import('@/services/decrees/decrees');
  return {
    ...helpers,
    useDecreeSummary: () => ({ data: mockDecrees.summary, isLoading: false }),
    useDecreesByDiploma: () => ({ data: mockDecrees.rows, isLoading: false }),
    useDecreesByInitiative: () => ({ data: mockDecrees.rows, isLoading: false }),
    useDecreesList: (filter: string | null) => {
      mockDecrees.lastFilter = filter;
      return {
        data: {
          pages: [
            {
              items: mockDecrees.rows,
              totalCount: mockDecrees.totalCount,
              unavailable: mockDecrees.unavailable,
            },
          ],
        },
        isLoading: false,
        error: null,
        hasNextPage: false,
        fetchNextPage: vi.fn(),
        isFetchingNextPage: false,
        refetch: vi.fn(),
      };
    },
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
    mockDecrees.rows = [];
    mockDecrees.summary = null;
    mockDecrees.totalCount = null;
    mockDecrees.unavailable = false;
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

  describe('Depois da votação', () => {
    const fact = (id: string) => screen.getByTestId(id).textContent;

    it('shows the counts of decrees with source, scope and data date, and a timeline per decree', () => {
      mockDecrees.summary = DECREE_SUMMARY;
      mockDecrees.rows = [AWAITING_DECREE, VETOED_DECREE, UNIDENTIFIED_DECREE];
      mockDecrees.totalCount = 126;
      const { container } = renderPage();

      const heading = screen.getByRole('heading', { level: 2, name: 'Depois da votação' });
      const section = heading.closest('section') as HTMLElement;
      expect(section).toHaveAttribute('id', 'depois-da-votacao');
      expect(section).toHaveTextContent('XVII Legislatura');
      expect(section).toHaveTextContent('Dados atualizados a 30 de dezembro de 2026');
      expect(
        within(section).getByRole('link', { name: 'Iniciativas no parlamento.pt' })
      ).toHaveAttribute('href', 'https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx');

      expect(fact('decrees-total')).toBe('126');
      expect(fact('decrees-sent')).toBe('124');
      expect(fact('decrees-promulgated')).toBe('116');
      expect(fact('decrees-vetoed')).toBe('5');
      expect(fact('decrees-awaiting')).toBe('3');
      // A real zero, counted from a loaded table, is shown as zero.
      expect(fact('decrees-confirmed')).toBe('0');
      expect(section).toHaveTextContent('Inclui 1 decreto cujo número o ficheiro não indica.');

      expect(within(section).getAllByTestId('decree-process')).toHaveLength(3);
      expect(section).toHaveTextContent(
        'A mostrar 3 de 126 decretos, do passo mais recente para o mais antigo'
      );
      expect(
        screen.getByRole('link', { name: 'Depois da votação: promulgações e vetos' })
      ).toHaveAttribute('href', '#depois-da-votacao');

      expectNoScoreLanguage(container.textContent);
      // Counts of decrees only: nothing per party.
      expect(section.textContent).not.toMatch(/\b(PSD|PS|CH|IL|BE|PCP|L|PAN|CDS-PP)\b/);
    });

    it('shows «sem dados», never zero, when the table is empty or missing', () => {
      mockDecrees.summary = { ...DECREE_SUMMARY, total_decrees: 0, vetoed_count: 0 };
      renderPage();
      for (const id of [
        'decrees-total',
        'decrees-sent',
        'decrees-promulgated',
        'decrees-vetoed',
        'decrees-awaiting',
        'decrees-confirmed',
      ]) {
        expect(fact(id)).toBe('sem dados');
      }
      expect(
        screen.getByText('Sem dados de decretos disponíveis nesta base de dados.')
      ).toBeInTheDocument();
      expect(
        screen.getByText('Ainda não há passos de decretos carregados (sem dados).')
      ).toBeInTheDocument();
    });

    it('keeps the missing-table case apart from a filter with no decrees', () => {
      mockDecrees.summary = null;
      mockDecrees.unavailable = true;
      const { unmount } = renderPage('/diplomas?decreto=vetados');
      expect(fact('decrees-vetoed')).toBe('sem dados');
      expect(
        screen.getByText('Sem dados de decretos disponíveis nesta base de dados.')
      ).toBeInTheDocument();
      unmount();

      mockDecrees.summary = DECREE_SUMMARY;
      mockDecrees.unavailable = false;
      mockDecrees.totalCount = 0;
      renderPage('/diplomas?decreto=confirmados');
      expect(screen.getByText('Nenhum decreto com este filtro nos dados atuais.')).toBeTruthy();
      expect(screen.getByText('Não há decretos com este filtro.')).toBeInTheDocument();
    });

    it('filters by the address and by the buttons, without touching the diploma filters', () => {
      mockDecrees.summary = DECREE_SUMMARY;
      mockDecrees.rows = [VETOED_DECREE];
      mockDecrees.totalCount = 5;
      renderPage('/diplomas?decreto=vetados&tipo=Lei');

      const vetoed = screen.getByRole('button', { name: 'Vetados' });
      expect(vetoed).toHaveAttribute('aria-pressed', 'true');
      expect(mockDecrees.lastFilter).toBe('vetoed');
      expect(screen.getByRole('button', { name: 'Lei' })).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(screen.getByRole('button', { name: 'À espera de promulgação' }));
      expect(mockDecrees.lastFilter).toBe('awaiting');
      expect(vetoed).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getByRole('button', { name: 'Lei' })).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(screen.getByRole('button', { name: 'Confirmados depois de veto' }));
      expect(mockDecrees.lastFilter).toBe('confirmed');
    });
  });
});
