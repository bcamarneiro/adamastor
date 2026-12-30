import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LoadingDisplay from './LoadingDisplay';

describe('LoadingDisplay', () => {
  it('diz em português que está a carregar, por omissão', () => {
    render(<LoadingDisplay />);

    expect(screen.getByText('A carregar...', { selector: 'p' })).toBeTruthy();
    expect(screen.queryByText('Loading...')).toBeNull();
  });

  it('aceita outra mensagem', () => {
    render(<LoadingDisplay message="A ler o Parlamento" />);

    expect(screen.getByText('A ler o Parlamento')).toBeTruthy();
  });
});
