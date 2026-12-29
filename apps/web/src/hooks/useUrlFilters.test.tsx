import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useUrlFilters, useUrlText } from './useUrlFilters';

function Probe() {
  const { get, set } = useUrlFilters();
  const { input, setInput, value } = useUrlText('q');
  const navigate = useNavigate();
  return (
    <>
      <input aria-label="texto" value={input} onChange={(e) => setInput(e.target.value)} />
      <button type="button" onClick={() => set({ fase: 'Entrada' })}>
        fase
      </button>
      <button type="button" onClick={() => set({ fase: null, q: null })}>
        limpar
      </button>
      <button type="button" onClick={() => navigate('/?q=fora')}>
        fora
      </button>
      <output data-testid="value">{value}</output>
      <output data-testid="fase">{get('fase')}</output>
      <output data-testid="url">{useLocation().search}</output>
    </>
  );
}

const text = (id: string) => screen.getByTestId(id).textContent;
const field = () => screen.getByLabelText('texto') as HTMLInputElement;
const start = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Probe />
    </MemoryRouter>
  );

describe('useUrlFilters', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('lê os filtros do endereço', () => {
    start('/?q=creches&fase=Entrada');

    expect(field().value).toBe('creches');
    expect(text('fase')).toBe('Entrada');
  });

  it('só escreve o texto no endereço quando o leitor pára de escrever', () => {
    start('/');
    fireEvent.change(field(), { target: { value: 'creches' } });
    expect(text('url')).toBe('');

    act(() => vi.advanceTimersByTime(300));
    expect(text('url')).toBe('?q=creches');
  });

  it('mudar um filtro não apaga os outros, e limpar deixa o endereço vazio', () => {
    start('/?q=creches');
    fireEvent.click(screen.getByText('fase'));
    expect(text('url')).toBe('?q=creches&fase=Entrada');

    fireEvent.click(screen.getByText('limpar'));
    expect(text('url')).toBe('');
    expect(field().value).toBe('');
  });

  it('acompanha um endereço que muda por fora', () => {
    start('/?q=creches');
    fireEvent.click(screen.getByText('fora'));

    expect(field().value).toBe('fora');
    act(() => vi.advanceTimersByTime(300));
    expect(text('url')).toBe('?q=fora');
  });
});
