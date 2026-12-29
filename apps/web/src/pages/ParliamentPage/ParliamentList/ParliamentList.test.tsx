import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveLegislature } from '@/services/legislature';
import type {
  ParliamentDeputy,
  ParliamentFilters,
  ParliamentPageResult,
  ParliamentSummary,
} from '@/services/parliament';
import {
  createMockDeputyStatus,
  createMockParliamentDeputy,
  createMockParliamentSummary,
  createParliamentDeputiesList,
} from '@/test/mocks/parliament';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import ParliamentList from './ParliamentList';

type DeputiesHookState = {
  data: { pages: ParliamentPageResult[] } | undefined;
  isLoading: boolean;
  isError: boolean;
  refetch: ReturnType<typeof vi.fn>;
  hasNextPage: boolean;
  fetchNextPage: ReturnType<typeof vi.fn>;
  isFetchingNextPage: boolean;
};

type SummaryHookState = {
  data: ParliamentSummary | undefined;
  isLoading: boolean;
};

type LegislatureHookState = {
  data: ActiveLegislature | null | undefined;
  isPending: boolean;
};

let deputiesState: DeputiesHookState;
let summaryState: SummaryHookState;
let legislatureState: LegislatureHookState;
let lastFilters: ParliamentFilters | undefined;

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/services/legislature', () => ({
  useCurrentLegislature: () => legislatureState,
}));
vi.mock('@/services/parliament', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/parliament')>();
  return {
    ...actual,
    useParliamentDeputies: (filters: ParliamentFilters) => {
      lastFilters = filters;
      return deputiesState;
    },
    useParliamentSummary: () => summaryState,
  };
});

function Address() {
  return <span data-testid="address">{useLocation().search}</span>;
}

function renderList(address = '/parliament') {
  return render(
    <MemoryRouter initialEntries={[address]}>
      <ParliamentList />
      <Address />
    </MemoryRouter>
  );
}

function typeSearch(value: string) {
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value } });
  act(() => vi.advanceTimersByTime(300));
}

function setDeputies(
  items: ParliamentDeputy[],
  overrides: Partial<DeputiesHookState> & { totalCount?: number | null } = {}
) {
  const { totalCount = items.length, ...rest } = overrides;
  deputiesState = {
    ...deputiesState,
    data: { pages: [{ items, totalCount }] },
    ...rest,
  };
}

describe('ParliamentList', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    lastFilters = undefined;
    legislatureState = {
      data: { number: 17, roman: 'XVII' },
      isPending: false,
    };
    summaryState = {
      data: createMockParliamentSummary({ totalDeputies: 230 }),
      isLoading: false,
    };
    deputiesState = {
      data: { pages: [{ items: createParliamentDeputiesList(5), totalCount: 5 }] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Header and legislature', () => {
    it('shows title, breadcrumbs, stated order, "em funções" scope, and legislature from config', () => {
      legislatureState = { data: { number: 18, roman: 'XVIII' }, isPending: false };
      renderList();

      expect(screen.getByRole('heading', { level: 1, name: 'Parlamento' })).toBeTruthy();
      expect(screen.getByText('XVIII Legislatura')).toBeTruthy();
      expect(screen.getByRole('navigation', { name: 'Navegação estrutural' })).toBeTruthy();
      expect(screen.getByRole('status').textContent).toBe(
        '5 deputados em funções, por ordem alfabética'
      );
      expect(screen.queryByRole('note')).toBeNull();
    });

    it('derives legislature from deputy data when legislature_config has no active row', () => {
      legislatureState = { data: null, isPending: false };
      setDeputies([createMockParliamentDeputy({ legislature: 17 })]);
      renderList();

      expect(screen.getByText('XVII Legislatura')).toBeTruthy();
    });
  });

  describe('Loading, error, and empty states', () => {
    it('shows loading status and skeletons while loading', () => {
      deputiesState = { ...deputiesState, data: undefined, isLoading: true };
      const { container } = renderList();

      expect(screen.getByRole('status').textContent).toBe('A carregar deputados…');
      expect(container.querySelectorAll('[class*="animate-pulse"]').length).toBeGreaterThan(0);
    });

    it('shows error alert and retries on button click', () => {
      deputiesState = { ...deputiesState, data: undefined, isError: true };
      renderList();

      const alert = screen.getByRole('alert');
      expect(alert.textContent).toContain('Erro ao carregar dados');
      fireEvent.click(within(alert).getByRole('button', { name: 'Tentar novamente' }));
      expect(deputiesState.refetch).toHaveBeenCalledTimes(1);
    });

    it('shows empty state when no deputies match active filters', () => {
      setDeputies([]);
      renderList('/parliament?q=inexistente');

      expect(screen.getByText('Sem deputados')).toBeTruthy();
      expect(screen.getByText('Nenhum deputado corresponde a estes filtros.')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Limpar filtros' })).toBeTruthy();
    });

    it('shows empty state when legislature has no active deputies', () => {
      setDeputies([]);
      renderList();

      expect(screen.getByText('Sem deputados')).toBeTruthy();
      expect(
        screen.getByText('Não há deputados em funções disponíveis para esta legislatura.')
      ).toBeTruthy();
    });
  });

  describe('Summary statistics', () => {
    it('displays active deputies count ("Deputados em funções") from the database', () => {
      summaryState = {
        data: createMockParliamentSummary({ totalDeputies: 230 }),
        isLoading: false,
      };
      renderList();

      expect(screen.getByText('Deputados em funções')).toBeTruthy();
      expect(screen.getByText('230')).toBeTruthy();
      expect(screen.getByText('Círculos eleitorais')).toBeTruthy();
      expect(screen.getByText('Partidos')).toBeTruthy();
    });

    it('writes "sem dados" when summary total is missing', () => {
      summaryState = {
        data: createMockParliamentSummary({ totalDeputies: null }),
        isLoading: false,
      };
      renderList();

      expect(screen.getByText('sem dados')).toBeTruthy();
    });
  });

  describe('URL filters, search, and mandate toggle', () => {
    it('defaults to "Em funções" and passes includeFormer: false', () => {
      renderList();

      expect(screen.getByRole('button', { name: 'Em funções' }).getAttribute('aria-pressed')).toBe(
        'true'
      );
      expect(
        screen
          .getByRole('button', { name: 'Em funções e mandatos anteriores' })
          .getAttribute('aria-pressed')
      ).toBe('false');
      expect(lastFilters?.includeFormer).toBe(false);
    });

    it('initializes filters including mandato=todos from the URL and passes them to the database query', () => {
      renderList('/parliament?q=joao&circulo=Lisboa&partido=PS&mandato=todos');

      expect((screen.getByLabelText('Nome') as HTMLInputElement).value).toBe('joao');
      expect((screen.getByLabelText('Círculo') as HTMLSelectElement).value).toBe('Lisboa');
      expect((screen.getByLabelText('Partido') as HTMLSelectElement).value).toBe('PS');
      expect(
        screen
          .getByRole('button', { name: 'Em funções e mandatos anteriores' })
          .getAttribute('aria-pressed')
      ).toBe('true');
      expect(screen.getByRole('status').textContent).toBe(
        '5 deputados (em funções e mandatos anteriores), por ordem alfabética'
      );
      expect(lastFilters).toEqual({
        legislature: 17,
        search: 'joao',
        district: 'Lisboa',
        party: 'PS',
        includeFormer: true,
      });
    });

    it('syncs search, district, party, and mandate toggle to the URL and clears them all', () => {
      renderList();

      typeSearch('joao');
      fireEvent.change(screen.getByLabelText('Círculo'), { target: { value: 'Porto' } });
      fireEvent.change(screen.getByLabelText('Partido'), { target: { value: 'PSD' } });
      fireEvent.click(screen.getByRole('button', { name: 'Em funções e mandatos anteriores' }));
      expect(screen.getByTestId('address').textContent).toBe(
        '?q=joao&circulo=Porto&partido=PSD&mandato=todos'
      );

      fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
      act(() => vi.advanceTimersByTime(300));
      expect(screen.getByTestId('address').textContent).toBe('');
      expect((screen.getByLabelText('Nome') as HTMLInputElement).value).toBe('');
      expect(screen.getByRole('button', { name: 'Em funções' }).getAttribute('aria-pressed')).toBe(
        'true'
      );
    });

    it('clears the search input with Escape', () => {
      renderList('/parliament?q=joao');
      fireEvent.keyDown(screen.getByLabelText('Nome'), { key: 'Escape' });
      act(() => vi.advanceTimersByTime(300));

      expect((screen.getByLabelText('Nome') as HTMLInputElement).value).toBe('');
      expect(screen.getByTestId('address').textContent).toBe('');
    });
  });

  describe('Pagination', () => {
    it('shows load-more button with progress count and calls fetchNextPage', () => {
      setDeputies(createParliamentDeputiesList(2), {
        totalCount: 230,
        hasNextPage: true,
      });

      renderList();

      expect(screen.getByRole('status').textContent).toBe(
        'A mostrar 2 de 230 deputados em funções, por ordem alfabética'
      );

      const loadMore = screen.getByRole('button', { name: 'Ver mais deputados' });
      fireEvent.click(loadMore);
      expect(deputiesState.fetchNextPage).toHaveBeenCalledTimes(1);
    });

    it('moves focus to the first newly appended deputy after loading more', () => {
      const page1 = createParliamentDeputiesList(2);
      const page2 = [
        createMockParliamentDeputy({
          id: 'dep-uuid-3',
          short_name: 'Sofia Almeida',
          name: 'Sofia Maria Almeida',
        }),
      ];
      deputiesState = {
        ...deputiesState,
        data: { pages: [{ items: page1, totalCount: 3 }] },
        hasNextPage: true,
      };

      const { rerender } = renderList();
      fireEvent.click(screen.getByRole('button', { name: 'Ver mais deputados' }));

      deputiesState = {
        ...deputiesState,
        data: {
          pages: [
            { items: page1, totalCount: 3 },
            { items: page2, totalCount: 3 },
          ],
        },
        hasNextPage: false,
      };

      rerender(
        <MemoryRouter initialEntries={['/parliament']}>
          <ParliamentList />
          <Address />
        </MemoryRouter>
      );

      const newLink = screen.getByRole('link', { name: /Sofia Almeida/ });
      expect(document.activeElement).toBe(newLink);
    });
  });

  describe('Deputy rows, database party colors, and neutrality', () => {
    it('links each deputy to /deputado/:id, uses DB party color, and shows non-Efetivo status', () => {
      setDeputies([
        createMockParliamentDeputy({
          id: 'uuid-42',
          short_name: 'Ana Ferreira',
          name: 'Ana Paula Ferreira',
          is_active: false,
          parties: { id: 'p-1', acronym: 'L', color: '#00AA4F' },
          districts: { id: 'd-1', name: 'Setúbal' },
          deputy_status_history: [createMockDeputyStatus({ status: 'Renunciou', end_date: null })],
        }),
      ]);

      const { container } = renderList('/parliament?mandato=todos');

      const link = screen.getByRole('link', { name: /Ana Ferreira/ });
      expect(link.getAttribute('href')).toBe('/deputado/uuid-42');
      expect(screen.getByText('Renunciou')).toBeTruthy();
      expect(screen.getByText('Setúbal')).toBeTruthy();

      const swatch = screen.getByTestId('party-swatch');
      expect(swatch.getAttribute('style')).toContain('background-color');
      expectNoScoreLanguage(container.textContent);
      expectNoGradeLetter(container);
    });

    it('shows "sem dados" when party or district is null', () => {
      setDeputies([
        createMockParliamentDeputy({
          id: 'uuid-missing',
          short_name: 'Sem Filiacao',
          name: 'Sem Filiacao',
          parties: null,
          districts: null,
        }),
      ]);

      renderList();

      expect(screen.getAllByText('sem dados')).toHaveLength(2);
    });
  });
});
