import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ComparisonMetric } from '@/types/comparison';
import { ComparisonBars } from './ComparisonBars';

function metrica(label: string, valueA: number, valueB: number): ComparisonMetric {
  return {
    label,
    valueA,
    valueB,
    winnerA: valueA > valueB,
    winnerB: valueB > valueA,
    tie: false,
    higherIsBetter: true,
  };
}

describe('ComparisonBars — formatação por omissão', () => {
  it('mostra uma casa decimal nas médias com acento', () => {
    render(
      <ComparisonBars
        metrics={[metrica('Pontuação Média', 72.3, 60.1)]}
        nameA="Lisboa"
        nameB="Porto"
      />
    );

    expect(screen.getByText('72.3')).toBeTruthy();
    expect(screen.getByText('60.1')).toBeTruthy();
  });

  it('mostra os números inteiros sem casas decimais', () => {
    render(
      <ComparisonBars metrics={[metrica('Deputados Ativos', 10, 8)]} nameA="Lisboa" nameB="Porto" />
    );

    expect(screen.getByText('10')).toBeTruthy();
    expect(screen.getByText('8')).toBeTruthy();
  });
});
