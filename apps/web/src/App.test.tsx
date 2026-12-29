import { render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from './App';

vi.mock('./components/DataFreshnessBanner', () => ({ DataFreshnessBanner: () => null }));
vi.mock('./components/LoadingScreen/LoadingScreen', () => ({ default: () => null }));
vi.mock('./components/Onboarding', () => ({ OnboardingModal: () => null }));
vi.mock('./components/FourOFour/FourOFour', () => ({ default: () => null }));
vi.mock('./pages/LandingPage/LandingPage', () => ({ default: () => <div>início</div> }));
vi.mock('./pages/DeputyListPage', () => ({
  DeputyListPage: () => <div data-testid="deputy-list-page">{useLocation().pathname}</div>,
}));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
}

describe('App — a lista substitui o ranking', () => {
  it('mostra a lista de deputados em /lista', async () => {
    renderAt('/lista');

    expect((await screen.findByTestId('deputy-list-page')).textContent).toBe('/lista');
  });

  it('redireciona /ranking para /lista', async () => {
    renderAt('/ranking');

    expect((await screen.findByTestId('deputy-list-page')).textContent).toBe('/lista');
  });

  it('redireciona /ranking/completo para /lista', async () => {
    renderAt('/ranking/completo');

    expect((await screen.findByTestId('deputy-list-page')).textContent).toBe('/lista');
  });
});
