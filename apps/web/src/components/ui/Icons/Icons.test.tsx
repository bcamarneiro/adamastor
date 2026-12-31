import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AddCircle from './AddCircle';
import EllipsisVertical from './EllipsisVertical';
import Grid from './Grid';

// Os ícones têm um <title> que os leitores de ecrã anunciam: tem de estar em português.
describe('ícones com título em português', () => {
  it('Grid diz «Grelha»', () => {
    const { container } = render(<Grid />);
    expect(container.querySelector('title')?.textContent).toBe('Grelha');
  });

  it('AddCircle diz «Adicionar»', () => {
    const { container } = render(<AddCircle />);
    expect(container.querySelector('title')?.textContent).toBe('Adicionar');
  });

  it('EllipsisVertical diz «Mais opções»', () => {
    const { container } = render(<EllipsisVertical />);
    expect(container.querySelector('title')?.textContent).toBe('Mais opções');
  });
});
