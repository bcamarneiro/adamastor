import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorState } from './ErrorState';

describe('ErrorState', () => {
  it('diz o que falhou, em português, por omissão', () => {
    render(<ErrorState />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Não foi possível carregar esta página' })
    ).toBeTruthy();
    expect(screen.getByText('Tenta outra vez dentro de uns minutos.')).toBeTruthy();
  });

  it('mostra «Tentar novamente» quando há onRetry, e chama-o', () => {
    const onRetry = vi.fn();
    render(<ErrorState onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('não mostra botão sem onRetry nem action', () => {
    render(<ErrorState />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('aceita título e mensagem próprios', () => {
    render(<ErrorState title="Falhou o deputado" message="Volta mais tarde." />);
    expect(screen.getByRole('heading', { name: 'Falhou o deputado' })).toBeTruthy();
    expect(screen.getByText('Volta mais tarde.')).toBeTruthy();
  });
});
