import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { PartyStats } from '@/lib/supabase';
import { PartyCard } from './PartyCard';

const party = {
  id: 1,
  name: 'Partido Teste',
  acronym: 'PT',
  total_interventions: 12,
  total_initiatives: 3,
  total_votes: 40,
  total_deputies: 5,
  score: 72,
  rank: 1,
} as unknown as PartyStats;

function renderCard() {
  return render(
    <MemoryRouter>
      <PartyCard party={party} rank={1} />
    </MemoryRouter>
  );
}

describe('PartyCard — texto em português', () => {
  it('escreve «intervenções» com acento', () => {
    renderCard();

    expect(screen.getByText(/intervenções/)).toBeTruthy();
  });

  it('não mostra a forma sem acento', () => {
    renderCard();

    expect(screen.queryByText(/intervencoes/)).toBeNull();
  });

  it('diz «sem nota» e «sem pontuação» quando o partido não tem pontuação', () => {
    const semNota = { ...party, avg_work_score: null } as unknown as PartyStats;
    render(
      <MemoryRouter>
        <PartyCard party={semNota} />
      </MemoryRouter>
    );

    expect(screen.getByText('sem nota')).toBeTruthy();
    expect(screen.getByText('sem pontuação')).toBeTruthy();
    expect(screen.queryByText('N/A')).toBeNull();
    expect(screen.queryByText('pontos')).toBeNull();
  });
});
