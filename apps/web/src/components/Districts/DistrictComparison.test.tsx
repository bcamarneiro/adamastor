import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DistrictStats } from '@/lib/supabase';
import { DistrictComparison } from './DistrictComparison';

const lisboa = {
  id: 'lisboa',
  name: 'Lisboa',
  avg_work_score: 72.3,
  avg_attendance_rate: 85,
  active_deputies: 10,
  seat_count: 48,
} as unknown as DistrictStats;

const porto = {
  id: 'porto',
  name: 'Porto',
  avg_work_score: 60.1,
  avg_attendance_rate: 70,
  active_deputies: 8,
  seat_count: 40,
} as unknown as DistrictStats;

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
  render(<DistrictComparison />);

  fireEvent.click(screen.getByRole('button', { name: 'Distrito 1' }));
  fireEvent.click(screen.getByRole('button', { name: 'Distrito 2' }));
  fireEvent.click(screen.getByRole('button', { name: /Comparar Distritos/ }));
}

describe('DistrictComparison — textos em português', () => {
  it('escreve os títulos com acentos', () => {
    renderComparison();

    expect(screen.getByText('Comparação Detalhada')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Nova Comparação/ })).toBeTruthy();
    expect(screen.queryByText('Comparacao Detalhada')).toBeNull();
    expect(screen.queryByText(/Nova Comparacao/)).toBeNull();
  });

  it('escreve as métricas com acentos e com uma casa decimal', () => {
    renderComparison();

    expect(screen.getByText('Pontuação Média')).toBeTruthy();
    expect(screen.getByText('Assiduidade Média')).toBeTruthy();
    expect(screen.queryByText('Pontuacao Media')).toBeNull();
    expect(screen.queryByText('Assiduidade Media')).toBeNull();

    expect(screen.getAllByText('72.3').length).toBeGreaterThan(0);
    expect(screen.getAllByText('85.0%').length).toBeGreaterThan(0);
  });

  it('escreve «vitória» com acento no resumo final', () => {
    renderComparison();

    expect(screen.getByText(/vitória/)).toBeTruthy();
    expect(screen.queryByText(/vitoria/)).toBeNull();
  });
});
