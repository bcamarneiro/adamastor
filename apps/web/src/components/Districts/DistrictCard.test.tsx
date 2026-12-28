import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { DistrictStats } from '@/lib/supabase';
import { DistrictCard } from './DistrictCard';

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

describe('DistrictCard', () => {
  it('mostra a nota e a pontuação de um distrito com dados', () => {
    render(<DistrictCard district={lisboa} />);

    expect(screen.getByText('Lisboa')).toBeTruthy();
    expect(screen.getByText('A')).toBeTruthy();
    expect(screen.getByTestId('avg-grade').textContent).toBe('88.5');
    expect(screen.getByText('pontos')).toBeTruthy();
  });

  it('diz «sem nota» e «sem pontuação» quando o distrito não tem dados', () => {
    render(<DistrictCard district={evora} />);

    expect(screen.getByText('sem nota')).toBeTruthy();
    expect(screen.getByTestId('avg-grade').textContent).toBe('sem pontuação');
    expect(screen.queryByText('N/A')).toBeNull();
    expect(screen.queryByText('pontos')).toBeNull();
  });
});
