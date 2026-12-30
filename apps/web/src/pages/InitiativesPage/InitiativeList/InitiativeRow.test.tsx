import { render as renderBare, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { createInitiativeWithVotes, createMockInitiative } from '@/test/mocks/initiatives';
import InitiativeRow from './InitiativeRow';

const render = (ui: ReactElement) => renderBare(ui, { wrapper: MemoryRouter });

describe('InitiativeRow', () => {
  it('links the title to the page of the initiative and shows date, type and number, phase', () => {
    const initiative = createMockInitiative({
      id: 'ini-uuid-123',
      external_id: '314123',
      number: '42',
      type: 'Projeto de Lei',
      title: 'Lei de teste fiscal',
      status: 'Discussão',
      submitted_at: '2026-01-15',
    });

    render(<InitiativeRow initiative={initiative} />);

    const heading = screen.getByRole('heading', { level: 2, name: 'Lei de teste fiscal' });
    const link = screen.getByRole('link', { name: 'Lei de teste fiscal' });
    expect(heading.contains(link)).toBe(true);
    expect(link.getAttribute('href')).toBe('/initiatives/314123/details');

    // Date, then type and number, then phase: the order of every list.
    expect(screen.getByTestId('row-facts').textContent).toBe(
      '15/01/2026 · Projeto de Lei n.º 42 · Discussão'
    );
  });

  it('has no button that opens a panel: the page of the initiative has that content', () => {
    render(<InitiativeRow initiative={createInitiativeWithVotes()} />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('1 votação registada')).toBeTruthy();
  });

  it('keeps the official parlamento.pt link in the row', () => {
    const initiative = createMockInitiative({ external_id: '314123', title: 'Lei de teste' });
    render(<InitiativeRow initiative={initiative} />);

    const officialLink = screen.getByRole('link', { name: /Ver no parlamento\.pt/ });
    expect(officialLink.getAttribute('href')).toBe(
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=314123'
    );
  });

  it('says "sem dados" for a missing phase and a missing date, never a blank', () => {
    const initiative = createMockInitiative({ status: null, submitted_at: null });
    render(<InitiativeRow initiative={initiative} />);

    expect(screen.getByText('data de entrada: sem dados')).toBeTruthy();
    expect(screen.getByText('fase: sem dados')).toBeTruthy();
  });

  it('writes the themes it is given, each linking to its theme page', () => {
    render(<InitiativeRow initiative={createMockInitiative()} themes={['habitacao']} />);

    const theme = screen.getByRole('link', { name: 'Habitação' });
    expect(theme.getAttribute('href')).toBe('/temas/habitacao');
  });
});
