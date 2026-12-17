import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PartyStats } from '@/lib/supabase';
import { PartySelector } from './PartySelector';

vi.mock('@/services/parties', () => ({
  usePartyStats: () => ({ data: [], isLoading: false }),
}));

const partido = {
  id: 'ps',
  acronym: 'PS',
  name: 'Partido Socialista',
  color: '#ff0000',
  avg_work_score: 88.46,
} as unknown as PartyStats;

describe('PartySelector', () => {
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
});
