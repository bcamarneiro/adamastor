import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictStats } from '@/lib/supabase';
import { useDistrictStats } from '@/services/districts';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { DistrictSelector } from './DistrictSelector';

vi.mock('@/services/districts', () => ({
  useDistrictStats: vi.fn(() => ({ data: [], isLoading: false })),
}));

const lisboa: DistrictStats = {
  id: 'lisboa',
  name: 'Lisboa',
  seat_count: 48,
  active_deputies: 48,
  avg_attendance_rate: 90.4,
  total_proposals: 312,
};

const evora: DistrictStats = {
  id: 'evora',
  name: 'Évora',
  seat_count: 6,
  active_deputies: 6,
  avg_attendance_rate: null,
  total_proposals: 1,
};

describe('DistrictSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mostra o nome e o número de deputados do distrito selecionado, sem pontos', () => {
    const { container } = render(
      <DistrictSelector label="Distrito A" selected={lisboa} onSelect={() => {}} />
    );

    expect(screen.getByText('Lisboa')).toBeTruthy();
    expect(screen.getByText('48 deputados')).toBeTruthy();
    expectNoScoreLanguage(container.textContent);
    expect(container.textContent).not.toMatch(/\d+\.\d/);
  });

  it('dá ao botão de limpar um nome em português', () => {
    render(<DistrictSelector label="Distrito A" selected={lisboa} onSelect={() => {}} />);

    expect(screen.getByLabelText('Limpar seleção')).toBeTruthy();
    expect(screen.queryByLabelText('Limpar selecao')).toBeNull();
  });

  it('lista os distritos com o número de deputados, sem pontos', () => {
    vi.mocked(useDistrictStats).mockReturnValue({
      data: [lisboa, evora],
      isLoading: false,
    } as ReturnType<typeof useDistrictStats>);
    const { container } = render(
      <DistrictSelector label="Distrito A" selected={null} onSelect={() => {}} />
    );

    fireEvent.focus(screen.getByPlaceholderText('Procurar distrito...'));

    expect(screen.getByText('48 deputados')).toBeTruthy();
    expect(screen.getByText('6 deputados')).toBeTruthy();
    expectNoScoreLanguage(container.textContent);
    expect(screen.queryByText('N/A')).toBeNull();
  });
});
