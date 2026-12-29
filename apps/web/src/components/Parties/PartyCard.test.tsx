import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { PartyStats } from '@/lib/supabase';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import { PartyCard } from './PartyCard';

const party: PartyStats = {
  id: 'party-1',
  name: 'Partido Teste',
  acronym: 'PT',
  color: '#336699',
  deputy_count: 5,
  avg_attendance_rate: 87.6,
  total_proposals: 3,
  total_interventions: 12,
};

function renderCard(data: PartyStats = party) {
  return render(
    <MemoryRouter>
      <PartyCard party={data} />
    </MemoryRouter>
  );
}

describe('PartyCard', () => {
  it('mostra deputados, iniciativas e presenças médias', () => {
    renderCard();

    expect(screen.getByText('PT')).toBeTruthy();
    expect(screen.getByTestId('deputy-count').textContent).toBe('5 deputados');
    expect(screen.getByTestId('total-initiatives').textContent).toBe('3 iniciativas');
    expect(screen.getByTestId('avg-attendance').textContent).toBe('Presenças (média): 88 %');
  });

  it('escreve «Presenças» com acentos', () => {
    renderCard();

    expect(screen.getByText(/Presenças/)).toBeTruthy();
    expect(screen.queryByText(/Presencas/)).toBeNull();
  });

  it('não mostra nota, pontos nem posição', () => {
    const { container } = renderCard();

    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
    expect(container.textContent).not.toMatch(/perguntas|intervenções/);
  });

  it('omite as presenças quando a vista não dá a média, em vez de mostrar zero', () => {
    const { container } = renderCard({ ...party, avg_attendance_rate: null, total_proposals: 1 });

    expect(screen.queryByTestId('avg-attendance')).toBeNull();
    expect(screen.getByTestId('total-initiatives').textContent).toBe('1 iniciativa');
    expect(container.textContent).not.toMatch(/0 %|N\/A/);
  });

  it('leva à página do partido', () => {
    renderCard();

    expect(screen.getByRole('link').getAttribute('href')).toBe('/partidos/pt');
  });
});
