import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartyVote } from '@/services/votes';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { VoteDetailPage } from './VoteDetailPage';

const mockState = vi.hoisted(() => ({
  data: undefined as PartyVote | null | undefined,
  isFetching: false,
  isError: false,
  refetch: vi.fn(),
}));

const seoProps = vi.hoisted(() => ({
  current: null as { title?: string; description?: string; url?: string; noindex?: boolean } | null,
}));

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
// The theme labels fetch on their own and have their own test.
vi.mock('@/components/Themes/ThemeLabels', () => ({ ThemeLabels: () => null }));
vi.mock('@/components/SEO', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/SEO')>();
  return {
    ...actual,
    SEO: (props: { title?: string; description?: string; url?: string; noindex?: boolean }) => {
      seoProps.current = props;
      return null;
    },
  };
});
vi.mock('@/services/votes', async () => {
  const helpers = await import('@/services/votes/votes');
  return {
    ...helpers,
    useVote: () => ({
      data: mockState.data,
      isFetching: mockState.isFetching,
      isError: mockState.isError,
      refetch: mockState.refetch,
    }),
  };
});

const sampleVote: PartyVote = {
  external_id: 'V-420',
  initiative_id: 'init-uuid-420',
  session_number: 18,
  voted_at: '2026-03-15',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['PS', 'PSD', 'IL'],
  parties_against: ['CH', 'BE'],
  parties_abstain: ['PCP', 'L'],
  initiatives: {
    external_id: 'INI-777',
    number: '123/XVII',
    type: 'Projeto de Lei',
    title: 'Cria medidas de apoio ao transporte público regional',
  },
};

function renderPage(path = '/votacoes/V-420') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/votacoes/:voteId" element={<VoteDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('VoteDetailPage', () => {
  const originalShare = navigator.share;
  const originalClipboard = navigator.clipboard;

  beforeEach(() => {
    mockState.data = sampleVote;
    mockState.isFetching = false;
    mockState.isError = false;
    mockState.refetch = vi.fn();
    seoProps.current = null;
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'share', {
      value: originalShare,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: originalClipboard,
      configurable: true,
      writable: true,
    });
  });

  it('shows the loading state while fetching', () => {
    mockState.data = undefined;
    mockState.isFetching = true;

    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'A carregar…' })).toBeInTheDocument();
  });

  it('shows the error state with retry when the request fails', () => {
    mockState.data = undefined;
    mockState.isError = true;

    renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar esta votação.');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(mockState.refetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Ver todas as votações' })).toHaveAttribute(
      'href',
      '/votacoes'
    );
    expect(seoProps.current?.noindex).toBe(true);
  });

  it('shows the site not-found state for an unknown id', () => {
    mockState.data = null;

    renderPage('/votacoes/desconhecido');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Este número não vem na lista' })
    ).toBeInTheDocument();
    expect(seoProps.current?.noindex).toBe(true);
  });

  it('renders title as h1, metadata, VoteOutcome, explanation, official link and SEO', () => {
    const { container } = renderPage();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Cria medidas de apoio ao transporte público regional',
      })
    ).toBeInTheDocument();

    expect(screen.getByText('Projeto de Lei')).toBeInTheDocument();
    expect(screen.getByText('123/XVII')).toBeInTheDocument();
    expect(screen.getByText('15/03/2026')).toBeInTheDocument();
    expect(screen.getAllByText('Aprovado').length).toBeGreaterThanOrEqual(1);

    expect(screen.getByText('PS, PSD, IL')).toBeInTheDocument();
    expect(screen.getByText('CH, BE')).toBeInTheDocument();
    expect(screen.getByText('PCP, L')).toBeInTheDocument();

    expect(
      screen.getByText(/«A favor» apoia a proposta, «contra» rejeita-a e «abstenção»/)
    ).toBeInTheDocument();

    const officialLink = screen.getByRole('link', { name: 'Ver no parlamento.pt' });
    expect(officialLink).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=INI-777'
    );

    expect(seoProps.current).toEqual({
      title: 'Cria medidas de apoio ao transporte público regional',
      description:
        'Projeto de Lei 123/XVII — Aprovado a 15/03/2026. Como votou cada grupo parlamentar, com dados oficiais do Parlamento.',
      url: '/votacoes/V-420',
    });

    expectNoScoreLanguage(container.textContent);
  });

  it('shows «sem dados» for missing type and number, never zero', () => {
    mockState.data = {
      ...sampleVote,
      initiatives: {
        external_id: 'INI-777',
        number: null,
        type: null,
        title: 'Proposta sem metadados',
      },
    };

    renderPage();

    expect(screen.getAllByText('sem dados')).toHaveLength(2);
  });

  it('uses navigator.share when available and announces the result', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true });

    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Partilhar' }));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share).toHaveBeenCalledWith({
      title: 'Cria medidas de apoio ao transporte público regional',
      url: expect.stringMatching(/\/votacoes\/V-420$/),
    });
    expect(screen.getByRole('status')).toHaveTextContent('Ligação partilhada.');
  });

  it('does not fall back to copying when the reader cancels navigator.share', async () => {
    const abort = new DOMException('cancelled', 'AbortError');
    const share = vi.fn().mockRejectedValue(abort);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
      writable: true,
    });

    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Partilhar' }));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('falls back to copying the link when navigator.share is unavailable and announces it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
      writable: true,
    });

    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Partilhar' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/votacoes\/V-420$/));
    expect(screen.getByRole('status')).toHaveTextContent('Ligação copiada.');
  });

  it('announces an error when copying fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
      writable: true,
    });

    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Partilhar' }));

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Não foi possível copiar a ligação.')
    );
  });
});
