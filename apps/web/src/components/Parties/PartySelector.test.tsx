import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartyStats } from '@/lib/supabase';
import { usePartyStats } from '@/services/parties';
import { PartySelector } from './PartySelector';

vi.mock('@/services/parties', () => ({
  usePartyStats: vi.fn(() => ({ data: [], isLoading: false })),
}));

const partido = {
  id: 'ps',
  acronym: 'PS',
  name: 'Partido Socialista',
  color: '#ff0000',
  avg_work_score: 88.46,
} as unknown as PartyStats;

const semNota = {
  id: 'pn',
  acronym: 'PN',
  name: 'Partido Novo',
  color: '#000000',
  avg_work_score: null,
} as unknown as PartyStats;

describe('PartySelector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should label the average score in Portuguese with accents', () => {
    render(<PartySelector label="Partido" selected={partido} onSelect={() => {}} />);
    expect(screen.getByText('Pontuação média:')).toBeTruthy();
    expect(screen.getByText('88.5')).toBeTruthy();
  });

  it('should label the clear button in Portuguese with accents', () => {
    render(<PartySelector label="Partido" selected={partido} onSelect={() => {}} />);
    expect(screen.getByLabelText('Limpar seleção')).toBeTruthy();
    expect(screen.queryByLabelText('Limpar selecao')).toBeNull();
  });

  it('diz «sem pontuação» quando o partido escolhido não tem pontuação', () => {
    render(<PartySelector label="Partido" selected={semNota} onSelect={() => {}} />);

    expect(screen.getByText('sem pontuação')).toBeTruthy();
    expect(screen.queryByText('N/A')).toBeNull();
  });

  it('diz «sem pontuação» na lista quando um partido não tem pontuação', () => {
    vi.mocked(usePartyStats).mockReturnValue({
      data: [semNota],
      isLoading: false,
    } as unknown as ReturnType<typeof usePartyStats>);

    render(<PartySelector label="Partido" selected={null} onSelect={() => {}} />);

    fireEvent.focus(screen.getByPlaceholderText('Procurar partido...'));

    expect(screen.getByText('sem pontuação')).toBeTruthy();
    expect(screen.queryByText('N/A')).toBeNull();
  });
});
