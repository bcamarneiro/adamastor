import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InitiativeRecord } from '@/services/initiatives';
import {
  createInitiativeWithVotes,
  createMockInitiative,
  createMockInitiativeAuthor,
} from '@/test/mocks/initiatives';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import InitiativeDetails from './InitiativeDetails';

type DetailHookState = {
  data: InitiativeRecord | null | undefined;
  isLoading: boolean;
  isError: boolean;
  refetch: ReturnType<typeof vi.fn>;
};

let mockHookState: DetailHookState;

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/services/initiatives', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/initiatives')>();
  return {
    ...actual,
    useInitiativeDetail: () => mockHookState,
  };
});

vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));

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
    expect(screen.getByText('Aprovado por unanimidade')).toBeTruthy();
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

  it('shows "sem dados" for missing columns and a note when no votes are recorded', () => {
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
    expect(screen.getByText(/Sem votações registadas nos dados disponíveis/)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Autores' })).toBeNull();
  });
});
