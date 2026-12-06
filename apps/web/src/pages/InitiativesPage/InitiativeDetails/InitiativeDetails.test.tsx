import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import InitiativeDetails from './InitiativeDetails';

type UseInitiativesReturn = {
  initiatives: unknown[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
};

let mockHookState: UseInitiativesReturn = {
  initiatives: [],
  isLoading: false,
  isError: false,
  error: null,
};

vi.mock('@/services/initiatives/useInitiatives', () => ({
  useInitiatives: () => mockHookState,
}));

function renderDetails() {
  return render(
    <MemoryRouter initialEntries={['/iniciativas/123']}>
      <Routes>
        <Route path="/iniciativas/:selectedInitiativeId" element={<InitiativeDetails />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('InitiativeDetails', () => {
  it('mostra a mensagem em português quando a iniciativa não existe', () => {
    mockHookState = { initiatives: [], isLoading: false, isError: false, error: null };
    renderDetails();
    expect(screen.getByText('Iniciativa não encontrada')).toBeTruthy();
  });

  it('mostra o erro em português quando o pedido falha', () => {
    mockHookState = {
      initiatives: [],
      isLoading: false,
      isError: true,
      error: new Error('Falha de rede'),
    };
    renderDetails();
    expect(screen.getByRole('heading', { name: 'Erro ao carregar a iniciativa' })).toBeTruthy();
    expect(screen.getByText('Falha de rede')).toBeTruthy();
  });

  it('usa a mensagem em português quando o erro não é um Error', () => {
    mockHookState = {
      initiatives: [],
      isLoading: false,
      isError: true,
      error: 'x' as unknown as Error,
    };
    renderDetails();
    expect(screen.getByText('Ocorreu um erro inesperado')).toBeTruthy();
  });
});
