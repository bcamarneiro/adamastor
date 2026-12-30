import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InitiativeRecord } from '@/services/initiatives';
import {
  CONFIRMATION_REJECTED_DECREE,
  DECREE_SUMMARY,
  SECOND_VERSION_DECREE,
} from '@/test/mocks/decrees';
import {
  createInitiativeWithVotes,
  createMockInitiative,
  createMockInitiativeAuthor,
} from '@/test/mocks/initiatives';
import { pathDiploma, pathSources, resetPathSources } from '@/test/mocks/proposalPath';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import InitiativeDetails from './InitiativeDetails';

type DetailHookState = {
  data: InitiativeRecord | null | undefined;
  isLoading: boolean;
  isError: boolean;
  refetch: ReturnType<typeof vi.fn>;
};

let mockHookState: DetailHookState;
const mockDecreeSummary = vi.hoisted(() => ({
  current: null as import('@/services/decrees').DecreeProcessSummary | null,
}));

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/services/initiatives', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/initiatives')>();
  return {
    ...actual,
    useInitiativeDetail: () => mockHookState,
  };
});
// The path asks for its records on its own: here they come from `pathSources`.
vi.mock('@/services/proposalPath/useProposalPath', async () => {
  const { fakeUseProposalPath } = await import('@/test/mocks/proposalPath');
  return { useProposalPath: fakeUseProposalPath };
});
vi.mock('@/services/decrees/useDecrees', () => ({
  useDecreeSummary: () => ({ data: mockDecreeSummary.current, isLoading: false }),
}));
vi.mock('@/services/votes/useRecentVotes', () => ({
  useVoteParties: () => ({ data: ['PS', 'PSD'] }),
}));

vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
// The theme labels fetch on their own and have their own test.
vi.mock('@/components/Themes/ThemeLabels', () => ({ ThemeLabels: () => null }));

function renderDetails(id = '314501') {
  return render(
    <MemoryRouter initialEntries={[`/initiatives/${id}/details`]}>
      <Routes>
        <Route path="/initiatives/:selectedInitiativeId/details" element={<InitiativeDetails />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('InitiativeDetails', () => {
  beforeEach(() => {
    resetPathSources();
    mockDecreeSummary.current = null;
    mockHookState = {
      data: null,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
  });

  it('shows loading state while fetching', () => {
    mockHookState = { data: undefined, isLoading: true, isError: false, refetch: vi.fn() };
    const { container } = renderDetails();
    expect(container.querySelectorAll('[class*="animate-pulse"]').length).toBeGreaterThan(0);
  });

  it('shows the Portuguese not-found state when an old or unknown id has no match', () => {
    mockHookState = { data: null, isLoading: false, isError: false, refetch: vi.fn() };
    renderDetails('old-xvi-999999');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Iniciativa não encontrada' })
    ).toBeTruthy();
    const backLink = screen.getByRole('link', { name: 'Ver todas as iniciativas' });
    expect(backLink.getAttribute('href')).toBe('/initiatives');
  });

  it('shows error state and retries without exposing technical errors', () => {
    const refetch = vi.fn();
    mockHookState = { data: undefined, isLoading: false, isError: true, refetch };
    renderDetails();

    expect(screen.getByRole('heading', { name: 'Erro ao carregar a iniciativa' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('renders initiative details, legislature from data, votes, authors, and parlamento.pt link', () => {
    mockHookState = {
      data: createInitiativeWithVotes({
        external_id: '314599',
        number: '42',
        title: 'Altera o Código do Trabalho',
        legislature: 18,
        authors: [createMockInitiativeAuthor({ id: 'dep-7', short_name: 'Ana Silva' })],
      }),
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    const { container } = renderDetails('314599');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Altera o Código do Trabalho' })
    ).toBeTruthy();
    expect(screen.getAllByText(/XVIII Legislatura/).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Votação: Aprovado por unanimidade/ })).toBeTruthy();
    expect(screen.getByText(/por grupo parlamentar/)).toBeTruthy();

    const authorLink = screen.getByRole('link', { name: /Ana Silva/ });
    expect(authorLink.getAttribute('href')).toBe('/deputado/dep-7');

    const officialLink = screen.getByRole('link', { name: 'Ver no parlamento.pt' });
    expect(officialLink.getAttribute('href')).toBe(
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=314599'
    );
    expect(officialLink.getAttribute('target')).toBe('_blank');
    expect(officialLink.getAttribute('rel')).toBe('noopener noreferrer');

    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
  });

  it('shows "sem dados" for missing columns and says so when only the entry is known', () => {
    mockHookState = {
      data: createMockInitiative({
        number: null,
        status: null,
        submitted_at: null,
        party_votes: [],
        authors: [],
      }),
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    renderDetails();

    expect(screen.getAllByText('sem dados')).toHaveLength(3);
    const path = screen.getByTestId('proposal-path');
    expect(within(path).getByText('sem data')).toBeInTheDocument();
    expect(within(path).getByTestId('path-only-entry')).toHaveTextContent(
      'Sem mais passos registados depois da entrada.'
    );
    expect(screen.queryByRole('heading', { name: 'Autores' })).toBeNull();
  });

  it('puts the path directly after the cover and marks the entry as this page', () => {
    mockHookState = {
      data: createInitiativeWithVotes({ external_id: '314599' }),
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    renderDetails('314599');

    const headings = screen.getAllByRole('heading', { level: 2 }).map((el) => el.textContent);
    expect(headings[0]).toBe('O percurso desta proposta');
    expect(pathSources.lastInput?.initiativeIds).toEqual(['314599']);

    const path = screen.getByTestId('proposal-path');
    const current = path.querySelectorAll('[aria-current="step"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent('Entrada na Assembleia da República');
    expect(current[0]?.querySelector('a[href="/initiatives/314599/details"]')).toBeNull();
    // The vote is a step with its own page, and each group links to its party.
    expect(within(path).getByRole('link', { name: /Votação: Aprovado/ })).toBeInTheDocument();
    expect(within(path).getByRole('link', { name: 'PSD' })).toHaveAttribute(
      'href',
      '/partidos/psd'
    );
    // On its own page the initiative is not named again above its steps.
    expect(within(path).queryByRole('heading', { level: 3 })).toBeNull();
  });

  it('shows the diploma the initiative gave rise to as a step that links to it', () => {
    mockHookState = {
      data: createMockInitiative({ external_id: '315165' }),
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
    pathSources.diplomas = [pathDiploma({ initiative_external_ids: ['315165'] })];

    renderDetails('315165');

    const path = screen.getByTestId('proposal-path');
    expect(path).toHaveTextContent('Lei n.º 5-A/2026');
    const links = Array.from(path.querySelectorAll('a[href="/diplomas/125303"]'));
    expect(links.map((el) => el.textContent)).toEqual([
      expect.stringContaining('Publicação no Diário da Assembleia da República'),
      expect.stringContaining('Publicação em Diário da República'),
    ]);
    expect(screen.queryByRole('heading', { name: 'Deu origem a' })).not.toBeInTheDocument();
  });

  it('shows the steps of each decree of the initiative, one decree at a time', () => {
    mockHookState = {
      data: createMockInitiative({ external_id: '315160' }),
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
    mockDecreeSummary.current = DECREE_SUMMARY;
    pathSources.decrees = [SECOND_VERSION_DECREE, CONFIRMATION_REJECTED_DECREE];
    const { container } = renderDetails('315160');

    const section = screen.getByTestId('proposal-path');
    const states = Array.from(section.querySelectorAll('[data-testid="decree-state"]')).map(
      (el) => el.textContent
    );
    expect(states).toEqual([
      'Publicado como lei',
      'Vetado; reapreciado pela Assembleia da República',
    ]);
    expect(section).toHaveTextContent('Resultado da votação: Rejeitado');
    expect(section).toHaveTextContent('Dados atualizados a 30 de dezembro de 2026');
    // Already on this initiative: only the official link is offered.
    expect(section.querySelector('a[href="/initiatives/315160/details"]')).toBeNull();
    expect(
      container.querySelector(
        'a[href="https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=315160"]'
      )
    ).not.toBeNull();
    expect(screen.queryByRole('heading', { name: 'Depois da votação' })).toBeNull();
    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
  });

  it('says the path may be incomplete when a secondary request fails', () => {
    mockHookState = {
      data: createInitiativeWithVotes({ external_id: '314599' }),
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
    pathSources.failed = ['agenda'];

    renderDetails('314599');

    expect(screen.getByTestId('path-incomplete')).toHaveTextContent(
      'Não foi possível carregar: agenda. O percurso pode estar incompleto.'
    );
    expect(screen.getByRole('link', { name: /Votação: Aprovado/ })).toBeInTheDocument();
  });
});
