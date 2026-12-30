import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiplomaBrief } from '@/services/diplomas';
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
const mockDiplomas = vi.hoisted(() => ({ current: [] as DiplomaBrief[] }));

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/services/initiatives', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/initiatives')>();
  return {
    ...actual,
    useInitiativeDetail: () => mockHookState,
  };
});
vi.mock('@/services/diplomas', async () => {
  const helpers = await import('@/services/diplomas/diplomas');
  return {
    ...helpers,
    useDiplomasByInitiative: () => ({ data: mockDiplomas.current }),
  };
});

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
    mockDiplomas.current = [];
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

  it('mostra o bloco «Deu origem a» com ligação ao diploma quando existe', () => {
    mockHookState = {
      data: createMockInitiative({ external_id: '315165' }),
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
    mockDiplomas.current = [
      {
        external_id: '125303',
        type: 'Lei',
        number: '5-A',
        civil_year: 2026,
        title: 'Registo de Transparência da Representação de Interesses',
        is_published_dr: true,
        published_at: '2026-01-28',
        dar_published_at: '2026-01-08',
      },
    ];

    renderDetails('315165');

    expect(screen.getByRole('heading', { name: 'Deu origem a' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lei n.º 5-A/2026' })).toHaveAttribute(
      'href',
      '/diplomas/125303'
    );
  });

  it('omite o bloco «Deu origem a» quando a iniciativa não tem diplomas associados', () => {
    mockHookState = {
      data: createMockInitiative({ external_id: '315165' }),
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    renderDetails('315165');

    expect(screen.queryByRole('heading', { name: 'Deu origem a' })).not.toBeInTheDocument();
  });
});
