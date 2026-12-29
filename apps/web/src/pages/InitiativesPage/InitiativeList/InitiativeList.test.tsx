import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createInitiativesList,
  createMockInitiativesMetadata,
  createSearchableInitiatives,
} from '../../../test/mocks/initiatives';
import InitiativeList from './InitiativeList';

type HookState = {
  initiatives: ReturnType<typeof createInitiativesList>;
  metadata: ReturnType<typeof createMockInitiativesMetadata>;
  isLoading: boolean;
  isError: boolean;
  isSuccess: boolean;
  error: Error | null;
  refetch: () => void;
};

const loaded = (): HookState => ({
  initiatives: [],
  metadata: createMockInitiativesMetadata(),
  isLoading: false,
  isError: false,
  isSuccess: true,
  error: null,
  refetch: vi.fn(),
});

let hookState = loaded();

vi.mock('../../../services/initiatives/useInitiatives', () => ({
  useInitiatives: () => hookState,
}));

// jsdom has no layout, so the real virtualizer would render no row: here it renders them all.
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({ key: index, index, start: index * 72 })),
    getTotalSize: () => count * 72,
    measureElement: vi.fn(),
  }),
}));

// The page shell has its own tests
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));

/** `count` initiatives, the first with the oldest last phase. */
const initiativesInFileOrder = (count: number) =>
  createInitiativesList(count).map((initiative, i) => ({
    ...initiative,
    IniId: `init-${i + 1}`,
    IniTitulo: `Iniciativa de teste ${i + 1}`,
    latestEvent: {
      ...initiative.latestEvent,
      Fase: i % 2 === 0 ? 'Discussão' : 'Votação',
      DataFase: new Date(Date.UTC(2026, 0, i + 1)),
    },
  }));

function Address() {
  return <output data-testid="address">{useLocation().search}</output>;
}

function renderList(search = '') {
  return render(
    <MemoryRouter initialEntries={[`/initiatives${search}`]}>
      <InitiativeList />
      <Address />
    </MemoryRouter>
  );
}

const titles = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent);
const address = () => screen.getByTestId('address').textContent;
const searchField = () => screen.getByLabelText('Palavras do título') as HTMLInputElement;
const phaseField = () => screen.getByLabelText('Última fase') as HTMLSelectElement;

const stopTyping = () => act(() => vi.advanceTimersByTime(300));

describe('InitiativeList', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    hookState = loaded();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('says it is loading, with the title and the filters in place', () => {
    hookState.isLoading = true;
    renderList();

    expect(screen.getAllByRole('status')[0].textContent).toBe('A carregar iniciativas');
    expect(screen.getByRole('heading', { level: 1, name: 'Iniciativas' })).toBeTruthy();
    expect(searchField()).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Iniciativas' })).toBeNull();
  });

  it('says the list did not arrive and tries again', () => {
    Object.assign(hookState, { isError: true, error: new Error('Network error') });
    renderList();

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Erro ao carregar as iniciativas');
    expect(alert.textContent).not.toContain('Network error');

    fireEvent.click(within(alert).getByRole('button', { name: 'Tentar novamente' }));
    expect(hookState.refetch).toHaveBeenCalledTimes(1);
  });

  it('says there are no initiatives', () => {
    renderList();

    expect(screen.getByText('Não há iniciativas disponíveis.')).toBeTruthy();
  });

  it('lists them from the most recent phase to the oldest, as the page says', () => {
    hookState.initiatives = initiativesInFileOrder(3);
    renderList();

    expect(titles()).toEqual([
      'Iniciativa de teste 3',
      'Iniciativa de teste 2',
      'Iniciativa de teste 1',
    ]);
    expect(screen.getByText(/fase mais recente para a mais antiga/)).toBeTruthy();
  });

  it('tells each row its place in the whole list, which is only partly in the page', () => {
    hookState.initiatives = initiativesInFileOrder(100);
    renderList();

    const rows = within(screen.getByRole('list', { name: 'Iniciativas' })).getAllByRole('listitem');
    expect(rows).toHaveLength(100);
    expect(rows[41].getAttribute('aria-posinset')).toBe('42');
    expect(rows[41].getAttribute('aria-setsize')).toBe('100');
  });

  describe('filters', () => {
    beforeEach(() => {
      hookState.initiatives = createSearchableInitiatives().map((initiative) => ({
        ...initiative,
      }));
    });

    it('searches the title once the reader stops typing, and keeps it in the address', () => {
      renderList();
      const all = titles().length;

      fireEvent.change(searchField(), { target: { value: 'fiscal' } });
      expect(titles()).toHaveLength(all);

      stopTyping();
      expect(titles()).toEqual(['Reforma fiscal para empresas']);
      expect(address()).toBe('?q=fiscal');
    });

    it.each([
      'PROTEÇÃO',
      'protecao',
      'costeira prot',
    ])('finds «%s» in any spelling or order', (q) => {
      renderList();
      fireEvent.change(searchField(), { target: { value: q } });
      stopTyping();

      expect(titles()).toEqual(['Proteção ambiental costeira']);
    });

    it('starts from the filters in the address', () => {
      hookState.initiatives = initiativesInFileOrder(4);
      renderList('?q=teste&fase=Vota%C3%A7%C3%A3o');

      expect(searchField().value).toBe('teste');
      expect(phaseField().value).toBe('Votação');
      expect(titles()).toEqual(['Iniciativa de teste 4', 'Iniciativa de teste 2']);
    });

    it('filters by phase and announces how many are left', () => {
      hookState.initiatives = initiativesInFileOrder(5);
      renderList();
      fireEvent.change(phaseField(), { target: { value: 'Votação' } });

      expect(titles()).toHaveLength(2);
      expect(screen.getAllByRole('status')[0].textContent).toBe('2 iniciativas');
      expect(address()).toBe('?fase=Vota%C3%A7%C3%A3o');
    });

    it('says nothing matches, and clears both filters', () => {
      renderList('?q=inexistente');
      expect(screen.getByText('Não há iniciativas com esses critérios.')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
      stopTyping();

      expect(searchField().value).toBe('');
      expect(address()).toBe('');
      expect(titles().length).toBeGreaterThan(1);
    });

    it('clears the search with Escape', () => {
      renderList('?q=fiscal');
      fireEvent.keyDown(searchField(), { key: 'Escape' });
      stopTyping();

      expect(searchField().value).toBe('');
      expect(address()).toBe('');
    });
  });

  it('opens several initiatives at once, and closes them', () => {
    hookState.initiatives = initiativesInFileOrder(3);
    renderList();
    const first = screen.getByRole('button', { name: 'Iniciativa de teste 3' });
    const second = screen.getByRole('button', { name: 'Iniciativa de teste 2' });

    fireEvent.click(first);
    fireEvent.click(second);
    expect(first.getAttribute('aria-expanded')).toBe('true');
    expect(second.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(first);
    expect(first.getAttribute('aria-expanded')).toBe('false');
    expect(second.getAttribute('aria-expanded')).toBe('true');
  });
});
