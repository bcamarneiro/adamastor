import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../../test/memoryStorage';

const lookup = vi.fn();
const refetch = vi.fn();
const stats = vi.fn();

// The choice between two circles asks for the address of the second one.
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ single: () => Promise.resolve({ data: { slug: 'porto' } }) }),
      }),
    }),
  },
}));
vi.mock('@/services/reportCard/useDistrictByPostal', () => ({
  useDistrictByPostal: (code: string | null) => lookup(code),
}));
vi.mock('@/services/districts', () => ({ useDistrictStats: () => stats() }));

const { CircleFinder } = await import('./CircleFinder');
const { SAVED_DISTRICT_KEY, useCircleChoice } = await import('@/services/circle/savedDistrict');

const CIRCLES = ['Aveiro', 'Europa', 'Fora da Europa', 'Porto'].map((name, index) => ({
  id: String(index),
  name,
  active_deputies: 2,
}));

const idle = { data: undefined, isFetching: false, error: null, refetch };
const found = (name: string, slug: string) => ({
  ...idle,
  data: { district: { id: 'd', name, slug }, error: null, ambiguous: false },
});

function Harness() {
  return <CircleFinder {...useCircleChoice()} />;
}
const show = () =>
  render(
    <MemoryRouter>
      <Harness />
    </MemoryRouter>
  );
const type = (value: string) => {
  fireEvent.change(screen.getByLabelText('O teu código postal'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Ver' }));
};
const stored = () => localStorage.getItem(SAVED_DISTRICT_KEY);

describe('CircleFinder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('localStorage', memoryStorage());
    lookup.mockReturnValue(idle);
    stats.mockReturnValue({ data: CIRCLES, error: null });
  });

  it('is titled "O teu círculo" and says where the choice goes', () => {
    show();
    expect(screen.getByRole('heading', { level: 2, name: 'O teu círculo' })).toBeInTheDocument();
    expect(screen.getByText(/fica guardada apenas neste navegador/)).toHaveTextContent(
      'não vai para estatísticas, para relatórios de erros nem para o endereço da página'
    );
  });

  it.each([
    ['4000', '4000'],
    ['4000123', '4000'],
    ['4000-123', '4000'],
  ])('looks up %s by its first four digits only', (typed, sent) => {
    show();
    type(typed);
    expect(lookup).toHaveBeenLastCalledWith(sent);
  });

  it('a postcode that is found becomes the circle, stays on the page and is stored', () => {
    lookup.mockImplementation((code) => (code === '4000' ? found('Porto', 'porto') : idle));
    show();
    type('4000-123');
    expect(screen.getByText('Porto', { selector: 'strong' })).toBeInTheDocument();
    expect(stored()).toBe('{"slug":"porto","name":"Porto"}');
    expect(screen.getByRole('status')).toHaveTextContent('Círculo escolhido: Porto.');
    expect(screen.getByRole('heading', { name: 'O teu círculo' })).toHaveFocus();
    expect(screen.queryByLabelText('O teu código postal')).toBeNull();
  });

  it('a postcode that is not found says so and points to the list', () => {
    lookup.mockImplementation((code) =>
      code
        ? {
            ...idle,
            data: {
              district: null,
              error: 'Distrito não encontrado para este código postal',
              ambiguous: false,
            },
          }
        : idle
    );
    show();
    type('0000');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Distrito não encontrado para este código postal. Também podes escolher o círculo na lista.'
    );
    expect(stored()).toBeNull();
  });

  it('a lookup that failed can be tried again with the same code', () => {
    lookup.mockImplementation((code) => (code ? { ...idle, error: new Error('rede') } : idle));
    show();
    type('4000');
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível procurar o círculo');
    expect(refetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ver' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('a code shared by two circles asks which one', async () => {
    lookup.mockImplementation((code) =>
      code
        ? {
            ...idle,
            data: {
              district: { id: 'b', name: 'Braga', slug: 'braga' },
              error: null,
              ambiguous: true,
              alternativeDistrict: 'Porto',
            },
          }
        : idle
    );
    show();
    type('4620');
    expect(screen.getByText(/abrange dois círculos/)).toBeInTheDocument();
    expect(stored()).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Porto' }));
    expect(stored()).toBe('{"slug":"porto","name":"Porto"}');
    expect(screen.getByText('Porto', { selector: 'strong' })).toBeInTheDocument();
  });

  it('lists every circle in the order it came, the emigration ones included', () => {
    show();
    const select = screen.getByLabelText('Ou escolhe o círculo na lista');
    expect([...select.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
      'Círculo eleitoral…',
      'Aveiro',
      'Europa',
      'Fora da Europa',
      'Porto',
    ]);
    expect(select).toHaveAccessibleDescription(/Por ordem alfabética.*Europa ou Fora da Europa/);
  });

  it('a circle picked from the list is stored without any request for the postcode', () => {
    show();
    fireEvent.change(screen.getByLabelText('Ou escolhe o círculo na lista'), {
      target: { value: 'fora-da-europa' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Escolher' }));
    expect(screen.getByText('Fora da Europa', { selector: 'strong' })).toBeInTheDocument();
    expect(stored()).toBe('{"slug":"fora-da-europa","name":"Fora da Europa"}');
    expect(lookup).not.toHaveBeenCalledWith(expect.any(String));
  });

  it('asks for a circle when the list is submitted empty', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Escolher' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escolhe um círculo da lista.');
    expect(screen.getByLabelText('Ou escolhe o círculo na lista')).toHaveFocus();
  });

  it('says so when the list of circles could not be loaded, and keeps the postcode', () => {
    stats.mockReturnValue({ data: undefined, error: new Error('rede') });
    show();
    expect(screen.getByText(/Não foi possível carregar a lista de círculos/)).toBeInTheDocument();
    expect(screen.getByLabelText('O teu código postal')).toBeInTheDocument();
  });

  it('keeps the circle select form rendered and disabled while loading to avoid layout shift', () => {
    stats.mockReturnValue({ data: undefined, isLoading: true, error: null });
    show();
    expect(screen.getByLabelText('Ou escolhe o círculo na lista')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Escolher' })).toBeDisabled();
  });

  it('can be used without choosing, and that can be undone', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Usar sem escolher' }));
    expect(screen.getByText('Estás a usar o site sem escolher um círculo.')).toBeInTheDocument();
    expect(stored()).toBe('{"none":true}');
    fireEvent.click(screen.getByRole('button', { name: 'Escolher um círculo' }));
    expect(screen.getByLabelText('O teu código postal')).toHaveFocus();
    expect(stored()).toBeNull();
  });

  it('greets a returning reader with the circle, and forgets it when asked', () => {
    localStorage.setItem(SAVED_DISTRICT_KEY, '{"slug":"europa","name":"Europa"}');
    show();
    expect(screen.getByText('Europa', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText(/Guardado só neste navegador/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Esquecer' }));
    expect(stored()).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Escolha esquecida: já não há nada guardado neste navegador.'
    );
    expect(screen.getByLabelText('O teu código postal')).toBeInTheDocument();
  });

  it('"mudar" goes straight to the postcode field', () => {
    localStorage.setItem(SAVED_DISTRICT_KEY, '{"slug":"europa","name":"Europa"}');
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Mudar de círculo' }));
    expect(screen.getByLabelText('O teu código postal')).toHaveFocus();
  });

  it('works when the browser refuses storage, and says the choice is not kept', () => {
    const blocked = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
    show();
    fireEvent.change(screen.getByLabelText('Ou escolhe o círculo na lista'), {
      target: { value: 'porto' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Escolher' }));
    expect(screen.getByText('Porto', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText(/não deixou guardar a escolha/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Esquecer' }));
    expect(screen.getByLabelText('O teu código postal')).toBeInTheDocument();
  });
});
