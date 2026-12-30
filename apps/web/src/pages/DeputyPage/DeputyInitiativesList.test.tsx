import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeputyInitiative } from '@/services/reportCard/useDeputyInitiatives';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { DeputyInitiativesList } from './DeputyInitiativesList';

const mockState = vi.hoisted(() => ({
  data: undefined as DeputyInitiative[] | undefined,
  isLoading: false,
  error: null as Error | null,
  calls: [] as [string, number][],
}));

vi.mock('@/services/reportCard/useDeputyInitiatives', () => ({
  useDeputyInitiatives: (deputyId: string, limit: number) => {
    mockState.calls.push([deputyId, limit]);
    return { data: mockState.data, isLoading: mockState.isLoading, error: mockState.error };
  },
}));

function renderList() {
  return render(
    <MemoryRouter>
      <DeputyInitiativesList deputyId="dep-1" />
    </MemoryRouter>
  );
}

describe('DeputyInitiativesList', () => {
  beforeEach(() => {
    mockState.data = undefined;
    mockState.isLoading = false;
    mockState.error = null;
    mockState.calls = [];
  });

  it('links each initiative to its own page, with scope, order and source stated', () => {
    mockState.data = [
      {
        external_id: '9001',
        title: 'Reforço da rede de transportes',
        number: '12',
        type: 'J',
        type_desc: 'Projeto de Lei',
        status: 'Votação na generalidade',
        submitted_at: '2026-03-02',
      },
      {
        external_id: '9002',
        title: null,
        number: null,
        type: null,
        type_desc: null,
        status: null,
        submitted_at: null,
      },
    ];
    const { container } = renderList();

    expect(mockState.calls[0]).toEqual(['dep-1', 5]);
    expect(container).toHaveTextContent(
      'As últimas 5 iniciativas legislativas da XVII Legislatura em que é autor ou coautor, da entrada mais recente para a mais antiga.'
    );
    const items = within(screen.getByTestId('deputy-initiatives')).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(
      within(items[0] as HTMLElement).getByRole('link', { name: 'Reforço da rede de transportes' })
    ).toHaveAttribute('href', '/initiatives/9001/details');
    expect(items[0]).toHaveTextContent('02/03/2026');
    expect(items[0]).toHaveTextContent(
      'Projeto de Lei n.º 12 · Última fase registada: Votação na generalidade'
    );
    // Missing columns are said to be missing, never filled in.
    expect(items[1]).toHaveTextContent('sem data');
    expect(items[1]).toHaveTextContent('Sem título');
    expect(items[1]).toHaveTextContent('Última fase registada: sem dados');
    expect(within(items[1] as HTMLElement).getByRole('link')).toHaveAttribute(
      'href',
      '/initiatives/9002/details'
    );
    expect(
      screen.getByRole('link', { name: /Fonte: parlamento.pt, dados abertos das iniciativas/ })
    ).toHaveAttribute('href', 'https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx');
    expectNoScoreLanguage(container.textContent);
  });

  it('says when the deputy signs no initiative, and when the request fails', () => {
    mockState.data = [];
    const { unmount } = renderList();
    expect(
      screen.getByText('Sem iniciativas registadas para este deputado na XVII Legislatura.')
    ).toBeInTheDocument();
    unmount();

    mockState.data = undefined;
    mockState.error = new Error('Failed to fetch');
    renderList();
    expect(screen.getByText('Não foi possível carregar as iniciativas.')).toBeInTheDocument();
    expect(screen.queryByTestId('deputy-initiatives')).toBeNull();
  });
});
