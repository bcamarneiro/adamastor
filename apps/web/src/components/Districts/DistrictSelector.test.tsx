import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictStats } from '@/lib/supabase';
import { DistrictSelector } from './DistrictSelector';

vi.mock('@/services/districts', () => ({
  useDistrictStats: () => ({ data: [], isLoading: false }),
}));

const lisboa: DistrictStats = {
  id: 'lisboa',
  name: 'Lisboa',
  seat_count: 48,
  active_deputies: 48,
  avg_work_score: 88.46,
  avg_attendance_rate: 0.9,
};

describe('DistrictSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mostra a pontuação média com acento quando há distrito selecionado', () => {
    render(<DistrictSelector label="Distrito A" selected={lisboa} onSelect={() => {}} />);

    expect(screen.getByText('Pontuação média:')).toBeTruthy();
    expect(screen.queryByText(/Pontuacao/)).toBeNull();
    expect(screen.getByText('88.5')).toBeTruthy();
  });

  it('dá ao botão de limpar um nome em português', () => {
    render(<DistrictSelector label="Distrito A" selected={lisboa} onSelect={() => {}} />);

    expect(screen.getByLabelText('Limpar seleção')).toBeTruthy();
    expect(screen.queryByLabelText('Limpar selecao')).toBeNull();
  });
});
