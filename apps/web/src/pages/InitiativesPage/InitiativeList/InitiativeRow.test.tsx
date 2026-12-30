import { fireEvent, render as renderBare, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { createInitiativeWithVotes, createMockInitiative } from '@/test/mocks/initiatives';
import InitiativeRow from './InitiativeRow';

const render = (ui: ReactElement) => renderBare(ui, { wrapper: MemoryRouter });

describe('InitiativeRow', () => {
  describe('collapsed row rendering', () => {
    it('renders type, number, title, status, submission date, and Details link', () => {
      const initiative = createMockInitiative({
        id: 'ini-uuid-123',
        external_id: '314123',
        number: '42',
        type: 'Projeto de Lei',
        title: 'Lei de teste fiscal',
        status: 'Discussão',
        submitted_at: '2026-01-15',
      });

      render(<InitiativeRow initiative={initiative} isExpanded={false} onToggle={() => {}} />);

      expect(screen.getByText('Projeto de Lei n.º 42')).toBeTruthy();
      expect(screen.getByRole('heading', { level: 2, name: 'Lei de teste fiscal' })).toBeTruthy();
      expect(screen.getByText('Discussão')).toBeTruthy();
      expect(screen.getByText('15/01/2026')).toBeTruthy();

      const detailsLink = screen.getByRole('link', {
        name: 'Detalhes da iniciativa Lei de teste fiscal',
      });
      expect(detailsLink.getAttribute('href')).toBe('/initiatives/314123/details');
      expect(detailsLink.textContent).toBe('Detalhes');
    });

    it('keeps the Details link outside the toggle button and sets aria-expanded=false', () => {
      const initiative = createMockInitiative({ title: 'Iniciativa acessível' });
      render(<InitiativeRow initiative={initiative} isExpanded={false} onToggle={() => {}} />);

      const button = screen.getByRole('button', { name: 'Iniciativa acessível' });
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.hasAttribute('aria-controls')).toBe(false);
      expect(button.contains(screen.getByRole('link'))).toBe(false);
    });

    it('shows "sem dados" when status is missing', () => {
      const initiative = createMockInitiative({ status: null, submitted_at: null });
      render(<InitiativeRow initiative={initiative} isExpanded={false} onToggle={() => {}} />);

      expect(screen.getByText('sem dados')).toBeTruthy();
    });
  });

  describe('expanded row rendering', () => {
    it('opens panel with DB metadata, legislature, and official parlamento.pt link', () => {
      const initiative = createMockInitiative({
        id: 'ini-uuid-123',
        external_id: '314123',
        title: 'Lei de teste fiscal',
        type: 'Proposta de Lei',
        status: 'Votação na generalidade',
        submitted_at: '2026-02-10',
        legislature: 17,
      });

      render(<InitiativeRow initiative={initiative} isExpanded={true} onToggle={() => {}} />);

      const button = screen.getByRole('button', { name: 'Lei de teste fiscal' });
      expect(button.getAttribute('aria-expanded')).toBe('true');
      const panel = document.getElementById(button.getAttribute('aria-controls') ?? '');
      expect(panel).toBeTruthy();
      expect(panel?.textContent).toContain('XVII Legislatura');
      expect(panel?.textContent).toContain('10/02/2026');

      const officialLink = screen.getByRole('link', { name: /Ver no parlamento\.pt/ });
      expect(officialLink.getAttribute('href')).toBe(
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=314123'
      );
    });

    it('renders recorded party votes with VoteOutcome and group-vote disclosure', () => {
      const initiative = createInitiativeWithVotes();
      render(<InitiativeRow initiative={initiative} isExpanded={true} onToggle={() => {}} />);

      expect(screen.getByText('1 votação registada')).toBeTruthy();
      expect(screen.getByRole('heading', { level: 3, name: 'Votações registadas' })).toBeTruthy();
      expect(screen.getByText(/por grupo parlamentar/)).toBeTruthy();
      expect(screen.getByText('Aprovado por unanimidade')).toBeTruthy();
      expect(screen.getByText('PSD, PS, CH, IL')).toBeTruthy();
    });

    it('shows "sem dados" for missing status and submission date in expanded panel', () => {
      const initiative = createMockInitiative({ status: null, submitted_at: null });
      render(<InitiativeRow initiative={initiative} isExpanded={true} onToggle={() => {}} />);

      expect(screen.getAllByText('sem dados').length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('user interactions', () => {
    it('toggles from the title button with initiative.id', () => {
      const handleToggle = vi.fn();
      const initiative = createMockInitiative({ id: 'ini-uuid-9', title: 'Proposta nove' });
      render(<InitiativeRow initiative={initiative} isExpanded={false} onToggle={handleToggle} />);

      fireEvent.click(screen.getByRole('button', { name: 'Proposta nove' }));
      expect(handleToggle).toHaveBeenCalledWith('ini-uuid-9');
    });

    it('does not toggle when clicking the Details link', () => {
      const handleToggle = vi.fn();
      const initiative = createMockInitiative();
      render(<InitiativeRow initiative={initiative} isExpanded={false} onToggle={handleToggle} />);

      fireEvent.click(screen.getByText('Detalhes'));
      expect(handleToggle).not.toHaveBeenCalled();
    });
  });
});
