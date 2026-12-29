import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { createMockDeputyListItem } from '../../test/mocks/deputyList';
import { expectNoGradeLetter, expectNoScoreLanguage } from '../../test/scoreLanguage';
import { DeputyCard } from './DeputyCard';

function renderCard(overrides: Parameters<typeof createMockDeputyListItem>[0] = {}) {
  return render(
    <MemoryRouter>
      <DeputyCard deputy={createMockDeputyListItem(overrides)} />
    </MemoryRouter>
  );
}

describe('DeputyCard', () => {
  it('mostra as presenças e as iniciativas como dois números separados', () => {
    renderCard();

    expect(screen.getByTestId('indicator-attendance').textContent).toBe('92 % presenças');
    expect(screen.getByTestId('indicator-initiatives').textContent).toBe('17 iniciativas');
  });

  it('não mostra letra de nota, pontos nem posição', () => {
    // Even if the row that reaches the card still carried the old fields, none is shown.
    const { container } = renderCard({
      ...({ grade: 'B', work_score: 78.5, national_rank: 10, district_rank: 3 } as object),
    });

    expectNoGradeLetter(container);
    expectNoScoreLanguage(container.textContent);
    expect(container.textContent).not.toMatch(/nacional|distrital|78[.,]5/);
    expect(screen.queryByTestId('grade-circle')).toBeNull();
  });

  it('diz «sem dados» quando não há registos de presenças, nunca 0 %', () => {
    renderCard({ attendance_rate: 0, meetings_total: 0 });

    expect(screen.getByTestId('indicator-attendance').textContent).toBe('presenças: sem dados');
    expect(screen.getByTestId('deputy-card').textContent).not.toContain('0 %');
  });

  it('diz «sem dados» quando o total de reuniões é nulo', () => {
    renderCard({ attendance_rate: null, meetings_total: null });

    expect(screen.getByTestId('indicator-attendance').textContent).toBe('presenças: sem dados');
  });

  it('mostra 0 % quando há reuniões registadas e nenhuma presença', () => {
    renderCard({ attendance_rate: 0, meetings_total: 40 });

    expect(screen.getByTestId('indicator-attendance').textContent).toBe('0 % presenças');
  });

  it('escreve «1 iniciativa» no singular e mostra zero como zero', () => {
    const { unmount } = renderCard({ proposal_count: 1 });
    expect(screen.getByTestId('indicator-initiatives').textContent).toBe('1 iniciativa');
    unmount();

    renderCard({ proposal_count: 0 });
    expect(screen.getByTestId('indicator-initiatives').textContent).toBe('0 iniciativas');
  });

  it('mostra o nome, o partido e o distrito e leva à página do deputado', () => {
    renderCard();

    expect(screen.getByText('Ana Exemplo')).toBeTruthy();
    expect(screen.getByText('PA')).toBeTruthy();
    expect(screen.getByText('Lisboa')).toBeTruthy();
    expect(screen.getByTestId('deputy-card').getAttribute('href')).toBe('/deputado/deputy-1');
  });
});
