import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageLabel } from '@/components/layout/siteMap';
import { summariseThemeCounts } from '@/services/themes/themes';
import { ThemeDetailPage } from './ThemeDetailPage';

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/components/FourOFour/FourOFour', () => ({
  default: () => <p>Página não encontrada</p>,
}));

const mockUseThemeCounts = vi.fn();
const mockUseThemeList = vi.fn();

vi.mock('@/services/themes/useThemes', () => ({
  useThemeCounts: () => mockUseThemeCounts(),
  useThemeList: (...args: unknown[]) => mockUseThemeList(...args),
}));

const summary = summariseThemeCounts([
  {
    theme: 'habitacao',
    legislature: 17,
    initiatives: 103,
    votes: 90,
    diplomas: 12,
    petitions: 4,
    questions: 0,
    classified_at: '2026-12-30T07:00:00Z',
  },
  {
    theme: 'saude',
    legislature: 17,
    initiatives: 290,
    votes: 200,
    diplomas: 20,
    petitions: 9,
    questions: 0,
    classified_at: '2026-12-30T07:00:00Z',
  },
]);

const vote = {
  external_id: '140001',
  session_number: 1,
  voted_at: '2026-12-18',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['AAA', 'BBB'],
  parties_against: ['CCC'],
  parties_abstain: [],
  initiative_external_id: '315001',
  initiative_number: '12',
  initiative_type: 'Projeto de Lei',
  initiative_title: 'Alarga o apoio ao arrendamento habitacional',
};

const initiative = {
  external_id: '315002',
  number: '45',
  type: 'J',
  type_desc: 'Projeto de Lei',
  title: 'Cria um regime de rendas acessíveis',
  status: 'Baixa comissão para discussão',
  submitted_at: '2026-11-03',
  has_vote: false,
};

function listResult(rows: unknown[], extra: Record<string, unknown> = {}) {
  return {
    data: { pages: [rows] },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    hasNextPage: false,
    fetchNextPage: vi.fn(),
    isFetchingNextPage: false,
    ...extra,
  };
}

function renderPage(entry = '/temas/habitacao') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/temas/:tema" element={<ThemeDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('ThemeDetailPage', () => {
  beforeEach(() => {
    mockUseThemeCounts.mockReturnValue({ data: summary });
    mockUseThemeList.mockReset();
    mockUseThemeList.mockImplementation((kind: string) =>
      listResult(kind === 'votes' ? [vote] : kind === 'initiatives' ? [initiative] : [])
    );
  });

  it('shows the latest votes first, each linking to its vote page', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Habitação' })).toBeInTheDocument();
    expect(mockUseThemeList).toHaveBeenLastCalledWith('votes', 'habitacao', {
      search: '',
      result: null,
      includeVoted: false,
    });
    expect(pressed('Votações')).toBe('true');

    const row = screen.getByTestId('theme-vote-row');
    expect(
      within(row).getByRole('link', { name: 'Alarga o apoio ao arrendamento habitacional' })
    ).toHaveAttribute('href', '/votacoes/140001');
    expect(within(row).getByText(/Aprovad/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 votação, da mais recente para a mais antiga'
    );
  });

  it('gives each count its scope, and "sem dados" for a kind that was never classified', () => {
    renderPage();

    expect(screen.getByTestId('theme-count-initiatives')).toHaveTextContent('103');
    expect(screen.getByText('Diplomas publicados em Diário da República')).toBeInTheDocument();
    expect(screen.getByTestId('theme-count-questions')).toHaveTextContent('sem dados');
    expect(screen.getByText(/Temas calculados a 30 de dezembro de 2026/)).toBeInTheDocument();
  });

  it('names each kind as the tabs of the site name its page, and has no generic «Ver também»', () => {
    renderPage();

    const choices = screen.getByRole('group', { name: 'O que queres ver' });
    expect(
      within(choices)
        .getAllByRole('button')
        .map((button) => button.textContent)
    ).toEqual(
      ['/votacoes', '/initiatives', '/diplomas', '/agenda', '/peticoes', '/perguntas'].map(
        pageLabel
      )
    );
    expect(screen.getByRole('button', { name: 'Leis e diplomas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Perguntas ao Governo' })).toBeInTheDocument();
    expect(screen.queryByText('Ver também')).toBeNull();
  });

  it('switches list and filter through the address', () => {
    renderPage('/temas/habitacao?ver=iniciativas');

    expect(pressed('Iniciativas')).toBe('true');
    expect(pressed('Sem votação registada')).toBe('true');
    const row = screen.getByTestId('theme-initiative-row');
    expect(
      within(row).getByRole('link', { name: 'Cria um regime de rendas acessíveis' })
    ).toHaveAttribute('href', '/initiatives/315002/details');
    expect(within(row).getByText(/Baixa comissão para discussão/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Todas' }));
    expect(mockUseThemeList).toHaveBeenLastCalledWith('initiatives', 'habitacao', {
      search: '',
      result: null,
      includeVoted: true,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Votações' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rejeitado' }));
    expect(mockUseThemeList).toHaveBeenLastCalledWith('votes', 'habitacao', {
      search: '',
      result: 'rejected',
      includeVoted: true,
    });
  });

  it('asks for 30 more with "ver mais"', () => {
    const fetchNextPage = vi.fn();
    mockUseThemeList.mockReturnValue(listResult([vote], { hasNextPage: true, fetchNextPage }));
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('A mostrar 1 votação');
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais votações' }));
    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('says there is none when a classified theme has an empty list', () => {
    renderPage('/temas/habitacao?ver=peticoes');

    expect(
      screen.getByRole('heading', { name: 'Não há petições deste tema.' })
    ).toBeInTheDocument();
  });

  it('says "sem dados" when the kind or the whole classification is missing', () => {
    renderPage('/temas/habitacao?ver=perguntas');
    expect(screen.getByRole('status')).toHaveTextContent('Sem dados de momento');

    mockUseThemeCounts.mockReturnValue({ data: null });
    mockUseThemeList.mockReturnValue(listResult([]));
    renderPage('/temas/saude');
    expect(screen.getAllByRole('status')[1]).toHaveTextContent('Sem dados de momento');
  });

  it('publishes the exact rule of the theme with a link to the full table', () => {
    renderPage();

    const rule = screen.getByTestId('theme-rule');
    expect(within(rule).getByText(/Comissão de Infraestruturas/)).toBeInTheDocument();
    expect(within(rule).getByTestId('theme-keywords')).toHaveTextContent('arrendamento');
    expect(
      within(rule).getByRole('link', { name: 'Ver a tabela completa na metodologia' })
    ).toHaveAttribute('href', '/metodologia#temas');
  });

  it('explains the catch-all and answers an unknown theme with the not-found page', () => {
    renderPage('/temas/outros');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Outros / sem tema atribuído' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('theme-rule')).toHaveTextContent(/são contados/);

    renderPage('/temas/nao-existe');
    expect(screen.getByText('Página não encontrada')).toBeInTheDocument();
  });

  it('points to the site about taxes from the theme of taxes, and from no other', () => {
    const { unmount } = renderPage('/temas/impostos');
    expect(screen.getByRole('link', { name: 'Os teus impostos' })).toHaveAttribute(
      'href',
      'https://camarneiro.com/impostos/'
    );
    unmount();
    renderPage('/temas/habitacao');
    expect(screen.queryByRole('link', { name: 'Os teus impostos' })).toBeNull();
  });
});
