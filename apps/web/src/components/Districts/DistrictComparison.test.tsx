import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DistrictStats } from '@/lib/supabase';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { DistrictComparison } from './DistrictComparison';

const lisboa: DistrictStats = {
  id: 'lisboa',
  name: 'Lisboa',
  avg_attendance_rate: 85,
  active_deputies: 10,
  seat_count: 48,
  total_proposals: 120,
};

const porto: DistrictStats = {
  id: 'porto',
  name: 'Porto',
  avg_attendance_rate: 70.25,
  active_deputies: 8,
  seat_count: 40,
  total_proposals: 95,
};

const distritos: Record<string, DistrictStats> = {
  'Distrito 1': lisboa,
  'Distrito 2': porto,
};

vi.mock('./DistrictSelector', () => ({
  DistrictSelector: ({
    label,
    onSelect,
  }: {
    label: string;
    onSelect: (d: DistrictStats) => void;
  }) => (
    <button type="button" onClick={() => onSelect(distritos[label])}>
      {label}
    </button>
  ),
}));

function renderComparison() {
  const view = render(<DistrictComparison />);

  fireEvent.click(screen.getByRole('button', { name: 'Distrito 1' }));
  fireEvent.click(screen.getByRole('button', { name: 'Distrito 2' }));
  fireEvent.click(screen.getByRole('button', { name: /Comparar Distritos/ }));
  return view;
}

describe('DistrictComparison — textos em português', () => {
  it('escreve os títulos com acentos', () => {
    renderComparison();

    expect(screen.getByText('Indicadores lado a lado')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Nova Comparação/ })).toBeTruthy();
    expect(screen.queryByText(/Nova Comparacao/)).toBeNull();
  });

  it('põe os indicadores dos dois distritos lado a lado', () => {
    renderComparison();

    expect(screen.getByText('Deputados ativos')).toBeTruthy();
    expect(screen.getByText('Assinaturas em iniciativas')).toBeTruthy();
    expect(screen.getByText('Presenças (média)')).toBeTruthy();
    expect(screen.queryByText('Presencas (media)')).toBeNull();
    expect(screen.getAllByTestId('chart-item')).toHaveLength(3);

    expect(screen.getByText('120')).toBeTruthy();
    expect(screen.getByText('95')).toBeTruthy();
    expect(screen.getByText('85,0 %')).toBeTruthy();
    expect(screen.getByText('70,3 %')).toBeTruthy();
  });

  it('não declara vencedor nem conta vitórias', () => {
    const { container } = renderComparison();

    expectNoScoreLanguage(container.textContent);
    expect(screen.getByTestId('comparison-note').textContent).toContain('sem vencedor');
    expect(screen.queryByText(/Resultado final/)).toBeNull();
  });
});
