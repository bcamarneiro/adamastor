import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import DebaixoDolhoLogo from './DebaixoDolhoLogo';

// O logótipo é usado no cabeçalho, no rodapé e no ecrã de carregamento. Quando o nome
// está escrito ao lado, fica escondido dos leitores de ecrã; sozinho, anuncia-se como «Debaixo d'olho».
describe('DebaixoDolhoLogo', () => {
  it("anuncia-se como «Debaixo d'olho» quando está sozinho", () => {
    const { container } = render(<DebaixoDolhoLogo />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('role')).toBe('img');
    expect(svg?.getAttribute('aria-label')).toBe("Debaixo d'olho");
    expect(svg?.hasAttribute('aria-hidden')).toBe(false);
  });

  it('fica escondido quando é decorativo', () => {
    const { container } = render(<DebaixoDolhoLogo decorative />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('usa o tamanho pedido, md por omissão', () => {
    const { container, rerender } = render(<DebaixoDolhoLogo />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('32');
    expect(svg?.getAttribute('height')).toBe('32');

    rerender(<DebaixoDolhoLogo size="lg" />);
    expect(container.querySelector('svg')?.getAttribute('width')).toBe('48');
  });

  it('passa a classe para o SVG', () => {
    const { container } = render(<DebaixoDolhoLogo size="sm" className="bg-yellow p-1" />);
    expect(container.querySelector('svg')?.getAttribute('class')).toBe('bg-yellow p-1');
  });
});
