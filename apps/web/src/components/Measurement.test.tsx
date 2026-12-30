import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Measurement } from './Measurement';

const measure = vi.fn();
const measurePage = vi.fn();
vi.mock('@/lib/measure', async (original) => ({
  ...(await original<typeof import('@/lib/measure')>()),
  measure: (...args: unknown[]) => measure(...args),
  measurePage: () => measurePage(),
}));

beforeEach(() => {
  measure.mockClear();
  measurePage.mockClear();
});

describe('Measurement', () => {
  it('counts a new page, and not a change of filter', () => {
    render(
      <MemoryRouter>
        <Measurement />
        <Link to="/?q=habitacao">Filtrar</Link>
        <Link to="/agenda">Agenda</Link>
      </MemoryRouter>
    );
    expect(measurePage).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Filtrar'));
    expect(measurePage).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Agenda'));
    expect(measurePage).toHaveBeenCalledTimes(2);
    expect(measure).not.toHaveBeenCalled();
  });

  it('counts a link to another site by the name of the site', () => {
    render(
      <MemoryRouter>
        <Measurement />
        <a href="https://www.parlamento.pt/pagina?id=1">Fonte</a>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByText('Fonte'));
    expect(measure).toHaveBeenCalledExactlyOnceWith('saiu para', { site: 'www.parlamento.pt' });
  });
});
