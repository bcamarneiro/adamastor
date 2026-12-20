import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ErrorDisplay from './ErrorDisplay';

describe('ErrorDisplay', () => {
  it('usa «Erro» como título por defeito', () => {
    render(<ErrorDisplay error={new Error('Falha')} />);
    expect(screen.getByRole('heading', { name: 'Erro' })).toBeTruthy();
  });

  it('mostra a mensagem do Error', () => {
    render(<ErrorDisplay error={new Error('Falha de rede')} />);
    expect(screen.getByText('Falha de rede')).toBeTruthy();
  });

  it('mostra a mensagem em português quando o erro não é um Error', () => {
    render(<ErrorDisplay title="Erro ao carregar" error="x" />);
    expect(screen.getByRole('heading', { name: 'Erro ao carregar' })).toBeTruthy();
    expect(screen.getByText('Ocorreu um erro inesperado')).toBeTruthy();
  });
});
