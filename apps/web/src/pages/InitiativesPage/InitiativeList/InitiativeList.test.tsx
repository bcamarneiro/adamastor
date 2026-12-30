import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  InitiativeFilters,
  InitiativeRecord,
  InitiativesPageResult,
} from '@/services/initiatives';
import type { ActiveLegislature } from '@/services/legislature';
import { createInitiativesList, createMockInitiative } from '@/test/mocks/initiatives';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import InitiativeList from './InitiativeList';

type HookState = {
  data: { pages: InitiativesPageResult[] } | undefined;
  isLoading: boolean;
  isError: boolean;
  refetch: ReturnType<typeof vi.fn>;
  hasNextPage: boolean;
  fetchNextPage: ReturnType<typeof vi.fn>;
  isFetchingNextPage: boolean;
};

let hookState: HookState;
let legislatureState: { data: ActiveLegislature | null | undefined; isPending: boolean };
let lastFilters: InitiativeFilters | undefined;

// The themes of each row are read apart from the list; these tests are about the list.
vi.mock('@/services/themes/useThemes', () => ({
  useRowThemes: () => new Map<string, string[]>(),
  useThemeFilterReady: () => false,
}));
vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/services/legislature', () => ({
  useCurrentLegislature: () => legislatureState,
}));
vi.mock('@/services/initiatives', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/initiatives')>();
  return {
    ...actual,
    useInitiatives: (filters: InitiativeFilters) => {
      lastFilters = filters;
      return hookState;
    },
  };
});

function Address() {
  return <span data-testid="address">{useLocation().search}</span>;
}

function renderList(search = '') {
  return render(
    <MemoryRouter initialEntries={[`/initiatives${search}`]}>
      <InitiativeList />
      <Address />
    </MemoryRouter>
  );
}

const address = () => screen.getByTestId('address').textContent;
const searchField = () => screen.getByLabelText('Pesquisar iniciativas') as HTMLInputElement;
const typeField = () => screen.getByLabelText('Tipo') as HTMLSelectElement;
const stopTyping = () => act(() => vi.advanceTimersByTime(300));

function setInitiatives(
  items: InitiativeRecord[],
  overrides: Partial<HookState> & { totalCount?: number | null } = {}
) {
  const { totalCount = items.length, ...rest } = overrides;
  hookState = {
    ...hookState,
    data: { pages: [{ items, totalCount }] },
    ...rest,
  };
}

describe('InitiativeList', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    lastFilters = undefined;
    legislatureState = {
      data: { number: 17, roman: 'XVII' },
      isPending: false,
    };
    hookState = {
      data: { pages: [{ items: [], totalCount: 0 }] },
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

  it('says it is loading, with the title, legislature, and filters in place', () => {
    hookState = { ...hookState, data: undefined, isLoading: true };
    renderList();

    expect(screen.getByRole('status').textContent).toBe('A carregar iniciativas…');
    expect(screen.getByRole('heading', { level: 1, name: 'Iniciativas' })).toBeTruthy();
    expect(screen.getByText('XVII Legislatura')).toBeTruthy();
    expect(searchField()).toBeTruthy();
    expect(typeField()).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Iniciativas' })).toBeNull();
  });

  it('derives legislature from the first initiative when legislature_config is absent', () => {
    legislatureState = { data: null, isPending: false };
    setInitiatives([createMockInitiative({ legislature: 18 })]);
    renderList();

    expect(screen.getByText('XVIII Legislatura')).toBeTruthy();
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('says the list did not arrive and retries on click', () => {
    hookState = { ...hookState, data: undefined, isError: true };
    renderList();

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Erro ao carregar as iniciativas');
    fireEvent.click(within(alert).getByRole('button', { name: 'Tentar novamente' }));
    expect(hookState.refetch).toHaveBeenCalledTimes(1);
  });

  it('says there are no initiatives when unfiltered', () => {
    renderList();

    expect(screen.getByText('Não há iniciativas disponíveis.')).toBeTruthy();
  });

  it('states the order and contains no score language or grades', () => {
    setInitiatives(createInitiativesList(3));
    const { container } = renderList();

    expect(screen.getByRole('status').textContent).toBe(
      '3 iniciativas, da mais recente para a mais antiga'
    );
    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
  });

  describe('filters in the address', () => {
    it('syncs search query once the reader stops typing and clears with Escape', () => {
      setInitiatives(createInitiativesList(2));
      renderList();

      fireEvent.change(searchField(), { target: { value: 'habitacao' } });
      expect(address()).toBe('');

      stopTyping();
      expect(address()).toBe('?q=habitacao');
      expect(lastFilters?.search).toBe('habitacao');

      fireEvent.keyDown(searchField(), { key: 'Escape' });
      stopTyping();
      expect(searchField().value).toBe('');
      expect(address()).toBe('');
    });

    it('initializes from q, tipo, votacao, and fase in the address', () => {
      setInitiatives(createInitiativesList(1));
      renderList('?q=saude&tipo=Proposta+de+Lei&votacao=com&fase=An%C3%BAncio');

      expect(searchField().value).toBe('saude');
      expect(typeField().value).toBe('Proposta de Lei');
      expect(
        screen.getByRole('button', { name: 'Com votação registada' }).getAttribute('aria-pressed')
      ).toBe('true');
      expect(screen.getByText('Só na fase «Anúncio».')).toBeTruthy();
      expect(lastFilters).toEqual({
        legislature: 17,
        search: 'saude',
        type: 'Proposta de Lei',
        status: 'Anúncio',
        withVotes: true,
        theme: null,
      });
    });

    it('filters by type and with-votes toggle and clears all filters', () => {
      setInitiatives([]);
      renderList();

      fireEvent.change(typeField(), { target: { value: 'Projeto de Lei' } });
      fireEvent.click(screen.getByRole('button', { name: 'Com votação registada' }));
      expect(address()).toBe('?tipo=Projeto+de+Lei&votacao=com');
      expect(screen.getByText('Não há iniciativas com esses critérios.')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
      stopTyping();
      expect(address()).toBe('');
      expect(typeField().value).toBe('');
      expect(screen.getByRole('button', { name: 'Todas' }).getAttribute('aria-pressed')).toBe(
        'true'
      );
    });
  });

  describe('pagination', () => {
    it('shows progress count and calls fetchNextPage when clicking load more', () => {
      setInitiatives(createInitiativesList(2), { totalCount: 1450, hasNextPage: true });
      renderList();

      expect(screen.getByRole('status').textContent).toBe(
        'A mostrar 2 de 1450 iniciativas, da mais recente para a mais antiga'
      );

      fireEvent.click(screen.getByRole('button', { name: 'Ver mais iniciativas' }));
      expect(hookState.fetchNextPage).toHaveBeenCalledTimes(1);
    });

    it('moves focus to the first newly appended initiative heading', () => {
      const page1 = createInitiativesList(2);
      const page2 = [
        createMockInitiative({
          id: 'ini-uuid-3',
          external_id: '315003',
          title: 'Terceira iniciativa carregada',
        }),
      ];
      hookState = {
        ...hookState,
        data: { pages: [{ items: page1, totalCount: 3 }] },
        hasNextPage: true,
      };

      const { rerender } = renderList();
      fireEvent.click(screen.getByRole('button', { name: 'Ver mais iniciativas' }));

      hookState = {
        ...hookState,
        data: {
          pages: [
            { items: page1, totalCount: 3 },
            { items: page2, totalCount: 3 },
          ],
        },
        hasNextPage: false,
      };

      rerender(
        <MemoryRouter initialEntries={['/initiatives']}>
          <InitiativeList />
          <Address />
        </MemoryRouter>
      );

      expect(document.activeElement).toBe(
        screen.getByRole('heading', { level: 2, name: 'Terceira iniciativa carregada' })
      );
    });
  });

  it('links each title to the page of that initiative, with nothing to open in the list', () => {
    setInitiatives(createInitiativesList(2));
    renderList();

    const rows = screen.getAllByTestId('initiative-row');
    expect(rows).toHaveLength(2);
    expect(
      screen.getByRole('link', { name: 'Iniciativa legislativa de teste 1' }).getAttribute('href')
    ).toMatch(/^\/initiatives\/.+\/details$/);
    expect(screen.queryByRole('button', { name: 'Iniciativa legislativa de teste 1' })).toBeNull();
    expect(document.querySelector('[aria-expanded]')).toBeNull();
  });
});
