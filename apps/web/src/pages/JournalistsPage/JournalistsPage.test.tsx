import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPOSITORY_URL } from '@/components/layout/siteMap';
import { matchFeedRequest } from '@/lib/feeds/routes';
import { JournalistsPage } from './JournalistsPage';

vi.stubGlobal('__APP_VERSION__', '0.0.0');

const mockUseGovernmentQuestionsSummary = vi.fn();
const mockUseThemeCounts = vi.fn();

vi.mock('@/services/questions', () => ({
  useGovernmentQuestionsSummary: () => mockUseGovernmentQuestionsSummary(),
}));

vi.mock('@/services/themes', () => ({
  useThemeCounts: () => mockUseThemeCounts(),
}));

vi.mock('@/components/DataFreshnessBanner', () => ({
  DataFreshnessBanner: () => null,
}));

const MOCK_MINISTRIES_SUMMARY = {
  data: {
    summary: {
      totals: {
        sent: 10,
        answered: 4,
        awaiting: 3,
        overdue: 3,
        excludedWithdrawn: 0,
        excludedReturned: 0,
        excludedUnsent: 0,
        medianAnswerDays: 20,
      },
      byMinistry: [
        {
          entityName: 'Ministro das Infraestruturas e Habitação',
          sent: 4,
          answered: 1,
          awaiting: 2,
          overdue: 1,
          medianAnswerDays: 25,
        },
        {
          entityName: 'Ministra da Saúde',
          sent: 3,
          answered: 1,
          awaiting: 1,
          overdue: 1,
          medianAnswerDays: 18,
        },
        {
          entityName: 'Ministra do Ambiente e Energia',
          sent: 3,
          answered: 2,
          awaiting: 0,
          overdue: 1,
          medianAnswerDays: 15,
        },
      ],
      byGroup: [],
      unattributedEntityCount: 0,
    },
    dataDate: '2026-12-29',
    asOfIso: '2026-12-30',
    partyColors: {},
    isUnavailable: false,
  },
  isLoading: false,
  isError: false,
};

function renderPage() {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={['/jornalistas']}>
        <JournalistsPage />
      </MemoryRouter>
    </HelmetProvider>
  );
}

describe('JournalistsPage', () => {
  const originalClipboard = navigator.clipboard;
  const writeText = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    writeText.mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    mockUseGovernmentQuestionsSummary.mockReturnValue(MOCK_MINISTRIES_SUMMARY);
    mockUseThemeCounts.mockReturnValue({
      data: { byTheme: new Map(), classifiedAt: '2026-12-29' },
    });
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: originalClipboard,
    });
  });

  it('renders all five sections and the verified filtered question links', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Para jornalistas' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'O que podes encontrar' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Seguir um assunto' })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Citar' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Antes de publicares' })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Quem faz isto' })).toBeInTheDocument();

    const list = screen.getByTestId('journalist-questions');
    const hrefs = within(list)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));

    expect(hrefs).toEqual([
      '/perguntas?estado=prazo-ultrapassado',
      '/diplomas?decreto=vetados#depois-da-votacao',
      '/diplomas?tipo=Lei&estado=publicado',
      '/votacoes?resultado=aprovado',
      '/temas/agricultura?ver=votacoes',
      '/initiatives?votacao=com',
      '/agenda?tipo=plenario',
    ]);
  });

  it('builds and copies theme, ministry, and word-search feed URLs accepted by matchFeedRequest', async () => {
    renderPage();

    // Theme builder
    const themeSelect = screen.getByLabelText('Tema');
    fireEvent.change(themeSelect, { target: { value: 'habitacao' } });
    const themeUrl = screen.getByTestId('theme-feed-url').textContent ?? '';
    expect(themeUrl).toBe('https://debaixo-dolho.vercel.app/feeds/temas/habitacao');
    expect(matchFeedRequest(new Request(themeUrl)).ok).toBe(true);

    fireEvent.click(screen.getByTestId('theme-feed-copy'));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(themeUrl));

    // Ministry builder (alphabetically sorted)
    const ministrySelect = screen.getByLabelText('Ministério ou entidade do Governo');
    const optionLabels = within(ministrySelect)
      .getAllByRole('option')
      .map((opt) => opt.textContent);
    expect(optionLabels).toEqual([
      'Ministra da Saúde',
      'Ministra do Ambiente e Energia',
      'Ministro das Infraestruturas e Habitação',
    ]);

    fireEvent.change(ministrySelect, {
      target: { value: 'Ministro das Infraestruturas e Habitação' },
    });
    const ministryUrl = screen.getByTestId('ministry-feed-url').textContent ?? '';
    expect(ministryUrl).toBe(
      'https://debaixo-dolho.vercel.app/feeds/perguntas/prazo-ultrapassado/ministro-das-infraestruturas-e-habitacao'
    );
    expect(matchFeedRequest(new Request(ministryUrl)).ok).toBe(true);

    fireEvent.click(screen.getByTestId('ministry-feed-copy'));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(ministryUrl));

    // Word search builder (validation + URL + copy, never written to window.location.search)
    const searchInput = screen.getByLabelText('Palavras a procurar');
    expect(screen.getByTestId('search-feed-copy')).toBeDisabled();

    fireEvent.change(searchInput, { target: { value: 'ab' } });
    expect(screen.getByRole('alert')).toHaveTextContent('pelo menos 3 caracteres');
    expect(screen.getByTestId('search-feed-copy')).toBeDisabled();

    fireEvent.change(searchInput, { target: { value: 'x'.repeat(81) } });
    expect(screen.getByRole('alert')).toHaveTextContent('no máximo 80 caracteres');
    expect(screen.getByTestId('search-feed-copy')).toBeDisabled();

    fireEvent.change(searchInput, { target: { value: '  habitação social  ' } });
    const searchUrl = screen.getByTestId('search-feed-url').textContent ?? '';
    expect(searchUrl).toBe(
      'https://debaixo-dolho.vercel.app/feeds/pesquisa?q=habita%C3%A7%C3%A3o%20social'
    );
    expect(matchFeedRequest(new Request(searchUrl)).ok).toBe(true);
    expect(screen.getByTestId('search-feed-copy')).toBeEnabled();

    fireEvent.click(screen.getByTestId('search-feed-copy'));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(searchUrl));
    expect(window.location.search).toBe('');
  });

  it('shows «sem dados» when the list of ministries is not available', () => {
    mockUseGovernmentQuestionsSummary.mockReturnValue({
      data: {
        summary: {
          totals: {
            sent: 0,
            answered: 0,
            awaiting: 0,
            overdue: 0,
            excludedWithdrawn: 0,
            excludedReturned: 0,
            excludedUnsent: 0,
            medianAnswerDays: null,
          },
          byMinistry: [],
          byGroup: [],
          unattributedEntityCount: 0,
        },
        dataDate: null,
        asOfIso: '2026-12-30',
        partyColors: {},
        isUnavailable: true,
      },
      isLoading: false,
      isError: false,
    });

    renderPage();

    expect(screen.getByTestId('ministry-feed-unavailable')).toHaveTextContent('sem dados');
    expect(screen.queryByLabelText('Ministério ou entidade do Governo')).not.toBeInTheDocument();
  });

  it('copies the ready citation text and links CSV pages, methodology, about and GitHub issues', async () => {
    renderPage();

    const citationText = screen.getByTestId('citation-text').textContent ?? '';
    expect(citationText).toContain('Assembleia da República');
    expect(citationText).toContain("Debaixo d'olho");

    fireEvent.click(screen.getByTestId('citation-copy'));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(citationText));

    expect(
      screen.getByRole('link', { name: 'Estado dos dados — secção «Descarregar»' })
    ).toHaveAttribute('href', '/dados#descarregar');
    expect(screen.getByRole('link', { name: /Licença MIT/i })).toHaveAttribute(
      'href',
      `${REPOSITORY_URL}/blob/main/LICENSE`
    );
    expect(screen.getByRole('link', { name: 'Ler a metodologia completa' })).toHaveAttribute(
      'href',
      '/metodologia'
    );
    expect(screen.getByRole('link', { name: "Sobre o Debaixo d'olho" })).toHaveAttribute(
      'href',
      '/about'
    );
    expect(screen.getByRole('link', { name: /novo registo no GitHub Issues/i })).toHaveAttribute(
      'href',
      `${REPOSITORY_URL}/issues/new`
    );
  });
});
