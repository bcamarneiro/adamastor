import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MetricBar } from './MetricBar';

describe('MetricBar', () => {
  it('escreve «Na média» quando o valor é igual à média', () => {
    render(<MetricBar label="Propostas" value={12} average={12} />);

    expect(screen.getByText('Na média')).toBeTruthy();
    expect(screen.queryByText(/Na media/)).toBeNull();
  });

  it('escreve «da média» com acento antes do valor da média', () => {
    render(<MetricBar label="Propostas" value={13} average={10} />);

    expect(screen.getByText('30% acima')).toBeTruthy();
    expect(screen.getByText('da média (10)')).toBeTruthy();
    expect(screen.queryByText(/da media/)).toBeNull();
  });

  it('mostra a média em percentagem quando a métrica é percentual', () => {
    render(<MetricBar label="Presenças" value={90} average={80} isPercentage />);

    expect(screen.getByText('da média (80.0%)')).toBeTruthy();
  });
});
