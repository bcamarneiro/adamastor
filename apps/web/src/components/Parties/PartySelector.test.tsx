import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartyStats } from '@/lib/supabase';
import { usePartyStats } from '@/services/parties';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { PartySelector } from './PartySelector';

vi.mock('@/services/parties', () => ({
  usePartyStats: vi.fn(() => ({ data: [], isLoading: false })),
}));

const partido: PartyStats = {
  id: 'pa',
  acronym: 'PA',
  name: 'Partido Alfa',
  color: '#ff0000',
  deputy_count: 78,
  avg_attendance_rate: 88.4,
  total_proposals: 210,
  total_interventions: 540,
};

const pequeno: PartyStats = {
  id: 'pb',
  acronym: 'PB',
  name: 'Partido Beta',
  color: '#000000',
  deputy_count: 2,
  avg_attendance_rate: null,
  total_proposals: 4,
  total_interventions: 9,
};

describe('PartySelector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mostra o número de deputados do partido escolhido, sem pontos', () => {
    const { container } = render(
      <PartySelector label="Partido" selected={partido} onSelect={() => {}} />
    );

    expect(screen.getByText('Deputados:')).toBeTruthy();
    expect(screen.getByText('78')).toBeTruthy();
    expectNoScoreLanguage(container.textContent);
  });

  it('should label the clear button in Portuguese with accents', () => {
    render(<PartySelector label="Partido" selected={partido} onSelect={() => {}} />);
    expect(screen.getByLabelText('Limpar seleção')).toBeTruthy();
    expect(screen.queryByLabelText('Limpar selecao')).toBeNull();
  });

  it('lista os partidos com o número de deputados, sem pontos', () => {
    vi.mocked(usePartyStats).mockReturnValue({
      data: [partido, pequeno],
      isLoading: false,
    } as unknown as ReturnType<typeof usePartyStats>);

    const { container } = render(
      <PartySelector label="Partido" selected={null} onSelect={() => {}} />
    );

    fireEvent.focus(screen.getByPlaceholderText('Procurar partido...'));

    expect(screen.getByText('78 deputados')).toBeTruthy();
    expect(screen.getByText('2 deputados')).toBeTruthy();
    expectNoScoreLanguage(container.textContent);
    expect(screen.queryByText('N/A')).toBeNull();
  });
});
