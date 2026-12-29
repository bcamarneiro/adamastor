import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DistrictComparison } from '@/components/Districts/DistrictComparison';
import type { DistrictStats } from '@/lib/supabase';
import { useDistrictStats } from '@/services/districts';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/services/districts', () => ({ useDistrictStats: vi.fn() }));

const district = (id: string, name: string, rest: Partial<DistrictStats>): DistrictStats => ({
  id,
  name,
  avg_attendance_rate: null,
  active_deputies: 5,
  seat_count: 5,
  total_proposals: 0,
  ...rest,
});

const districts = [
  district('1', 'Évora', {}),
  district('2', 'Lisboa', {
    avg_attendance_rate: 85,
    active_deputies: 48,
    total_proposals: 120,
  }),
  district('3', 'Porto', {
    avg_attendance_rate: 70.25,
    active_deputies: 40,
    total_proposals: 95,
  }),
];

const refetch = vi.fn();
function mockStats(state: object) {
  vi.mocked(useDistrictStats).mockReturnValue({
    data: districts,
    isLoading: false,
    error: null,
    refetch,
    ...state,
  } as unknown as ReturnType<typeof useDistrictStats>);
}

function Address() {
  return <output data-testid="url">{useLocation().search}</output>;
}

const start = (url = '/distritos/comparar') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <DistrictComparison />
      <Address />
    </MemoryRouter>
  );

const select = (name: string) => screen.getByLabelText(name) as HTMLSelectElement;
const optionsOf = (name: string) =>
  within(select(name))
    .getAllByRole('option')
    .map((option) => option.textContent);

describe('Comparison', () => {
  beforeEach(() => mockStats({}));

  it('mostra os indicadores assim que os dois lados estão escolhidos', () => {
    start();
    expect(screen.queryByTestId('comparison-note')).toBeNull();

    fireEvent.change(select('Primeiro círculo'), { target: { value: 'lisboa' } });
    expect(screen.getByText('Falta escolher o outro lado.')).toBeTruthy();

    fireEvent.change(select('Segundo círculo'), { target: { value: 'porto' } });
    expect(screen.getByText('A comparar Lisboa e Porto.').getAttribute('role')).toBe('status');
    expect(screen.getAllByTestId('chart-item')).toHaveLength(3);
    for (const figure of ['120', '95', '85,0 %', '70,3 %']) {
      expect(screen.getByText(figure)).toBeTruthy();
    }
  });

  it('guarda a comparação no endereço e abre a partir dele', () => {
    start('/distritos/comparar?a=evora&b=porto');

    expect(screen.getByText('A comparar Évora e Porto.')).toBeTruthy();
    expect(screen.getAllByText('sem dados')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Limpar escolhas' }));
    expect(screen.getByTestId('url').textContent).toBe('');
    expect(screen.queryByTestId('comparison-note')).toBeNull();
  });

  it('não deixa escolher o mesmo dos dois lados', () => {
    start('/distritos/comparar?a=lisboa');
    expect(optionsOf('Segundo círculo')).toEqual(['Escolhe um círculo', 'Évora', 'Porto']);
  });

  it('ignora um endereço com o mesmo círculo dos dois lados ou com um que não existe', () => {
    start('/distritos/comparar?a=lisboa&b=lisboa');
    expect(screen.getByText('Falta escolher o outro lado.')).toBeTruthy();
  });

  it('não declara vencedor e explica os números antes de os mostrar', () => {
    const { container } = start('/distritos/comparar?a=lisboa&b=porto');

    expectNoScoreLanguage(container.textContent);
    const note = screen.getByTestId('comparison-note');
    expect(note.textContent).toContain('sem vencedor');
    expect(note.textContent).toContain('conta dez vezes');
    const chart = screen.getByTestId('district-comparison-chart');
    expect(note.compareDocumentPosition(chart) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('deixa tentar outra vez quando os dados não chegam', () => {
    mockStats({ data: undefined, error: new Error('rede') });
    start();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalled();
  });
});
