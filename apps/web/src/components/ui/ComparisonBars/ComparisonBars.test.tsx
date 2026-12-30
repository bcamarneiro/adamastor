import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ComparisonMetric } from '@/types/comparison';
import { ComparisonBars } from './ComparisonBars';

describe('ComparisonBars', () => {
  it('mostra as casas decimais e o sufixo que o indicador pede', () => {
    const metric: ComparisonMetric = {
      label: 'Presenças (média)',
      valueA: 72.34,
      valueB: 60.1,
      decimals: 1,
      suffix: ' %',
    };
    render(<ComparisonBars metrics={[metric]} nameA="Lisboa" nameB="Porto" />);

    expect(screen.getByText('72,3 %')).toBeTruthy();
    expect(screen.getByText('60,1 %')).toBeTruthy();
  });

  it('mostra os números inteiros sem casas decimais', () => {
    render(
      <ComparisonBars
        metrics={[{ label: 'Deputados ativos', valueA: 10, valueB: 8 }]}
        nameA="Lisboa"
        nameB="Porto"
      />
    );

    expect(screen.getByText('10')).toBeTruthy();
    expect(screen.getByText('8')).toBeTruthy();
  });

  it('escreve «sem dados» em vez de zero quando falta o valor', () => {
    render(
      <ComparisonBars
        metrics={[{ label: 'Presenças (média)', valueA: null, valueB: 88, suffix: ' %' }]}
        nameA="Lisboa"
        nameB="Porto"
      />
    );

    expect(screen.getByText('sem dados')).toBeTruthy();
    expect(screen.getByText('88 %')).toBeTruthy();
  });

  it('não declara vencedor nem empate', () => {
    const { container } = render(
      <ComparisonBars
        metrics={[
          { label: 'Deputados ativos', valueA: 10, valueB: 8 },
          { label: 'Assinaturas em iniciativas', valueA: 5, valueB: 5 },
        ]}
        nameA="Lisboa"
        nameB="Porto"
      />
    );

    expect(screen.queryByText(/empate|venceu|vitória/i)).toBeNull();
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getAllByTestId('chart-item')).toHaveLength(2);
  });
});
