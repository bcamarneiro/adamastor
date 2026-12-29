import { render, screen } from '@testing-library/react';
import { CURRENT_LEGISLATURE_ROMAN } from 'shared';
import { describe, expect, it } from 'vitest';
import { PastLegislatureNote } from './PastLegislatureNote';

describe('PastLegislatureNote', () => {
  it('names the legislature when the data is from an earlier one', () => {
    render(<PastLegislatureNote legislature="XVI">Ver a lista.</PastLegislatureNote>);
    expect(screen.getByRole('note').textContent).toContain('Dados da XVI Legislatura');
  });

  it('says nothing for the current legislature or when the data does not tell', () => {
    const { container, rerender } = render(
      <PastLegislatureNote legislature={CURRENT_LEGISLATURE_ROMAN} />
    );
    expect(container.innerHTML).toBe('');
    rerender(<PastLegislatureNote />);
    expect(container.innerHTML).toBe('');
  });
});
