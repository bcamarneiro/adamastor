import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import InitiativeDetails from './InitiativeDetails';

type UseInitiativesReturn = {
  initiatives: unknown[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch?: () => void;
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

// Como o useInitiatives o devolve depois de interpretado: eventos com DataFase em Date.
const iniciativaCompleta = {
  IniId: '123',
  IniNr: '42',
  IniTitulo: 'Altera o Código do Trabalho',
  description: '',
  IniTipo: 'P',
  latestEvent: {
    CodigoFase: '20',
    Fase: 'Apreciação na generalidade',
    DataFase: new Date('2026-02-10'),
    OevId: '2',
  },
  IniEventos: [
    { CodigoFase: '10', Fase: 'Entrada', DataFase: new Date('2026-01-10'), OevId: '1' },
    {
      CodigoFase: '20',
      Fase: 'Apreciação na generalidade',
      DataFase: new Date('2026-02-10'),
      OevId: '2',
    },
  ],
};

vi.mock('@/components/SEO', () => ({ SEO: () => null }));

// The page shell has its own tests
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));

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

  it('says the file did not arrive and tries again', () => {
    const refetch = vi.fn();
    mockHookState = {
      initiatives: [],
      isLoading: false,
      isError: true,
      error: new Error('Failed to fetch initiatives: 500'),
      refetch,
    };
    renderDetails();
    expect(screen.getByRole('heading', { name: 'Erro ao carregar a iniciativa' })).toBeTruthy();
    // The technical reason is no use to the reader
    expect(screen.queryByText(/Failed to fetch/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('liga à ficha oficial da iniciativa no parlamento.pt', () => {
    mockHookState = {
      initiatives: [iniciativaCompleta],
      isLoading: false,
      isError: false,
      error: null,
    };
    renderDetails();

    const link = screen.getByRole('link', { name: 'Ver no parlamento.pt' });
    expect(link.getAttribute('href')).toBe(
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=123'
    );
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });
});
