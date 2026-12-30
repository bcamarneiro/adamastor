import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoScoreLanguage } from '../../test/scoreLanguage';

const stats = vi.fn();
const deputies = vi.fn();

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/services/districts', () => ({ useDistrictStats: () => stats() }));
vi.mock('@/services/reportCard/useDeputiesByDistrict', () => ({
  useDeputiesByDistrict: (id: string | null) => deputies(id),
}));

const { CircleDeputies } = await import('./CircleDeputies');

const deputy = (n: number, party = 'AAA') => ({
  id: `dep-${n}`,
  short_name: `Deputada ${n}`,
  party_acronym: party,
  party_color: '#123456',
});
const loaded = (rows: unknown[]) =>
  deputies.mockReturnValue({ data: rows, isLoading: false, error: null, refetch: vi.fn() });
const show = (district = { slug: 'porto', name: 'Porto' }) =>
  render(
    <MemoryRouter>
      <CircleDeputies district={district} />
    </MemoryRouter>
  );

describe('CircleDeputies', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stats.mockReturnValue({
      data: [
        { id: 'id-europa', name: 'Europa' },
        { id: 'id-porto', name: 'Porto' },
      ],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    loaded([]);
  });

  it('asks for the deputies of the circle with that address', () => {
    show();
    expect(deputies).toHaveBeenCalledWith('id-porto');
  });

  it('shows five at most, in the order received, and says how many there are', () => {
    loaded([1, 2, 3, 4, 5, 6, 7].map((n) => deputy(n)));
    const { container } = show();
    const rows = screen.getAllByRole('link', { name: /^Deputada/ });
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      '/deputado/dep-1',
      '/deputado/dep-2',
      '/deputado/dep-3',
      '/deputado/dep-4',
      '/deputado/dep-5',
    ]);
    expect(rows[0]).toHaveTextContent('Deputada 1');
    expect(rows[0]).toHaveTextContent('AAA');
    expect(
      screen.getByText(/Os primeiros 5 de 7 deputados em funções, por ordem alfabética\./)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver os 7 eleitos por Porto' })).toHaveAttribute(
      'href',
      '/distrito/porto'
    );
    expect(screen.getByRole('link', { name: 'parlamento.pt' })).toBeInTheDocument();
    expectNoScoreLanguage(container.textContent ?? '');
  });

  it('a small circle shows everyone', () => {
    loaded([deputy(1), deputy(2, 'BBB')]);
    show({ slug: 'europa', name: 'Europa' });
    expect(deputies).toHaveBeenCalledWith('id-europa');
    expect(screen.getAllByRole('link', { name: /^Deputada/ })).toHaveLength(2);
    expect(screen.getByText(/^2 deputados em funções, por ordem alfabética\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver a página de Europa' })).toHaveAttribute(
      'href',
      '/distrito/europa'
    );
  });

  it('writes "sem dados", not a zero, when the circle has no deputies on record', () => {
    const { container } = show();
    expect(screen.getByText(/^Sem dados: não há deputados em funções/)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\b0 deputados/);
  });

  it('writes "sem dados" for a stored circle that the data does not have', () => {
    deputies.mockReturnValue({ data: undefined, isLoading: false, error: null });
    show({ slug: 'atlantida', name: 'Atlântida' });
    expect(deputies).toHaveBeenCalledWith(null);
    expect(screen.getByText(/Sem dados para o círculo «Atlântida»/)).toBeInTheDocument();
  });

  it('offers to try again when the request fails', () => {
    deputies.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('rede'),
      refetch: vi.fn(),
    });
    show();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os deputados deste círculo.'
    );
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });
});
