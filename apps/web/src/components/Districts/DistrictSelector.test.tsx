import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictStats } from '@/lib/supabase';
import { useDistrictStats } from '@/services/districts';
import { DistrictSelector } from './DistrictSelector';

vi.mock('@/services/districts', () => ({
  useDistrictStats: vi.fn(() => ({ data: [], isLoading: false })),
}));

const lisboa: DistrictStats = {
  id: 'lisboa',
  name: 'Lisboa',
  seat_count: 48,
  active_deputies: 48,
  avg_work_score: 88.46,
  avg_attendance_rate: 0.9,
};

const evora: DistrictStats = {
  id: 'evora',
  name: 'Évora',
  seat_count: 6,
  active_deputies: 6,
  avg_work_score: null,
  avg_attendance_rate: null,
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

  it('diz «sem pontuação» quando o distrito selecionado não tem nota', () => {
    render(<DistrictSelector label="Distrito A" selected={evora} onSelect={() => {}} />);

    expect(screen.getByText('sem pontuação')).toBeTruthy();
    expect(screen.queryByText('N/A')).toBeNull();
  });

  it('diz «sem pontuação» na lista quando um distrito não tem nota', () => {
    vi.mocked(useDistrictStats).mockReturnValue({
      data: [lisboa, evora],
      isLoading: false,
    } as ReturnType<typeof useDistrictStats>);
    render(<DistrictSelector label="Distrito A" selected={null} onSelect={() => {}} />);

    fireEvent.focus(screen.getByPlaceholderText('Procurar distrito...'));

    expect(screen.getAllByText('sem pontuação')).toHaveLength(1);
    expect(screen.queryByText('N/A')).toBeNull();
  });
});
