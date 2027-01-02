import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

vi.mock('@/lib/sentry', () => ({
  Sentry: { captureException: vi.fn() },
}));

function Explode(): never {
  throw new Error('rebentou');
}

describe('ErrorBoundary', () => {
  it('mostra os filhos quando não há erro', () => {
    render(
      <ErrorBoundary>
        <p>tudo bem</p>
      </ErrorBoundary>
    );
    expect(screen.getByText('tudo bem')).toBeTruthy();
  });

  it('mostra o aviso em português quando um filho rebenta', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Explode />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Algo correu mal' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Recarregar página' })).toBeTruthy();
    vi.restoreAllMocks();
  });

  it('usa o fallback quando é dado', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary fallback={<p>plano B</p>}>
        <Explode />
      </ErrorBoundary>
    );
    expect(screen.getByText('plano B')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    vi.restoreAllMocks();
  });

  it('o botão recarrega a página', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const reload = vi.fn();
    const original = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...original, reload },
    });
    render(
      <ErrorBoundary>
        <Explode />
      </ErrorBoundary>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Recarregar página' }));
    expect(reload).toHaveBeenCalledTimes(1);
    Object.defineProperty(window, 'location', { configurable: true, value: original });
    vi.restoreAllMocks();
  });
});
