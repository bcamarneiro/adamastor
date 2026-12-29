import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { DistrictStats } from '@/lib/supabase';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import { DistrictCard } from './DistrictCard';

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
  seat_count: 3,
  active_deputies: 3,
  avg_attendance_rate: null,
  total_proposals: 1,
};

function renderCard(district: DistrictStats) {
  return render(
    <MemoryRouter>
      <DistrictCard district={district} />
    </MemoryRouter>
  );
}

describe('DistrictCard', () => {
  it('mostra deputados, iniciativas e presenças médias de um distrito com dados', () => {
    renderCard(lisboa);

    expect(screen.getByText('Lisboa')).toBeTruthy();
    expect(screen.getByTestId('deputy-count').textContent).toBe('48 deputados ativos');
    expect(screen.getByTestId('total-initiatives').textContent).toBe('312 iniciativas');
    expect(screen.getByTestId('avg-attendance').textContent).toBe('Presenças (média): 90 %');
  });

  it('não mostra nota, pontos nem posição', () => {
    const { container } = renderCard(lisboa);

    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
    expect(screen.queryByTestId('avg-grade')).toBeNull();
  });

  it('omite as presenças quando o distrito não tem média, em vez de mostrar zero', () => {
    const { container } = renderCard(evora);

    expect(screen.queryByTestId('avg-attendance')).toBeNull();
    expect(screen.getByTestId('total-initiatives').textContent).toBe('1 iniciativa');
    expect(container.textContent).not.toMatch(/0 %|N\/A/);
  });

  it('leva à página do círculo', () => {
    renderCard(evora);

    expect(screen.getByRole('link').getAttribute('href')).toBe('/distrito/evora');
  });
});
