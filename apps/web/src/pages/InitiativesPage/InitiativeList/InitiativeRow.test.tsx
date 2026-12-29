import { fireEvent, render as renderBare, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import InitiativeRow, { calcularDuracao, type InitiativeData } from './InitiativeRow';

const render = (ui: ReactElement) => renderBare(ui, { wrapper: MemoryRouter });

const titleButton = () => screen.getByRole('button', { name: 'Test Initiative Title' });

// Helper to create a mock initiative with default values
const createMockInitiative = (overrides: Partial<InitiativeData> = {}): InitiativeData => ({
  IniId: 'init-123',
  IniNr: '123/XVI/1',
  IniTitulo: 'Test Initiative Title',
  description: 'Test initiative description text.',
  IniTipo: 'P',
  IniEventos: [
    {
      OevId: 'evt-1',
      DataFase: new Date('2024-01-15'),
      CodigoFase: 'FASE1',
      Fase: 'Entrada',
      Observacoes: 'Initial observation',
    },
    {
      OevId: 'evt-2',
      DataFase: new Date('2024-03-20'),
      CodigoFase: 'FASE2',
      Fase: 'Discussão',
      Observacoes: '',
    },
  ],
  latestEvent: {
    OevId: 'evt-2',
    DataFase: new Date('2024-03-20'),
    CodigoFase: 'FASE2',
    Fase: 'Discussão',
    Observacoes: 'Latest observation',
    Responsavel: 'Comissão de Economia',
  },
  ...overrides,
});

describe('InitiativeRow', () => {
  describe('calcularDuracao helper', () => {
    it('should calculate duration between two dates in days', () => {
      const duration = calcularDuracao('2024-01-01', '2024-01-31');
      expect(duration).toBe(30);
    });

    it('should handle same day dates', () => {
      const duration = calcularDuracao('2024-01-01', '2024-01-01');
      expect(duration).toBe(0);
    });

    it('should use current date when end date is not provided', () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 10);
      const duration = calcularDuracao(startDate.toISOString());
      // Use range check due to potential time boundary issues with Math.ceil
      expect(duration).toBeGreaterThanOrEqual(10);
      expect(duration).toBeLessThanOrEqual(11);
    });
  });

  describe('collapsed row rendering', () => {
    it('should render the initiative number', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={false} onToggle={() => {}} />
      );

      expect(screen.getByText('Proposta de Lei n.º 123/XVI/1')).toBeTruthy();
    });

    it('should render the initiative title', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={false} onToggle={() => {}} />
      );

      expect(screen.getByText('Test Initiative Title')).toBeTruthy();
    });

    it('should render the latest phase', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={false} onToggle={() => {}} />
      );

      expect(screen.getByText('Discussão')).toBeTruthy();
    });

    it('says it is closed', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={false} onToggle={() => {}} />
      );

      expect(titleButton().getAttribute('aria-expanded')).toBe('false');
      expect(titleButton().hasAttribute('aria-controls')).toBe(false);
    });

    it('should render the Details link', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={false} onToggle={() => {}} />
      );

      const detailsLink = screen.getByText('Detalhes');
      expect(detailsLink).toBeTruthy();
      expect(detailsLink.getAttribute('href')).toBe('/initiatives/init-123/details');
    });

    it('mostra o link «Detalhes» em português, com rótulo acessível', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={false} onToggle={() => {}} />
      );

      const detailsLink = screen.getByText('Detalhes');
      expect(detailsLink.getAttribute('aria-label')).toBe(
        'Detalhes da iniciativa Test Initiative Title'
      );
      expect(screen.queryByText('Details')).toBeNull();
    });

    it('puts the title in a heading, so the list can be read by headings', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={false} onToggle={() => {}} />
      );

      const heading = screen.getByRole('heading', { level: 2, name: 'Test Initiative Title' });
      expect(heading.contains(titleButton())).toBe(true);
    });

    it('keeps the link outside the button', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={false} onToggle={() => {}} />
      );

      expect(titleButton().contains(screen.getByRole('link'))).toBe(false);
    });
  });

  describe('expanded row rendering', () => {
    it('says it is open and points to what it opened', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={true} onToggle={() => {}} />
      );

      expect(titleButton().getAttribute('aria-expanded')).toBe('true');
      const panel = document.getElementById(titleButton().getAttribute('aria-controls') ?? '');
      expect(panel?.textContent).toContain('Progresso no tempo');
    });

    it('nests the sections under the title', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={true} onToggle={() => {}} />
      );

      expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
      expect(screen.getByRole('heading', { level: 3, name: 'Descrição' })).toBeTruthy();
    });

    it('should render the description section when expanded', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={true} onToggle={() => {}} />
      );

      expect(screen.getByText('Descrição')).toBeTruthy();
      expect(screen.getByText('Test initiative description text.')).toBeTruthy();
    });

    it('should not render description section when description is empty', () => {
      render(
        <InitiativeRow
          initiative={createMockInitiative({ description: '' })}
          isExpanded={true}
          onToggle={() => {}}
        />
      );

      expect(screen.queryByText('Descrição')).toBeNull();
    });

    it('should render Timeline Progress section when expanded', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={true} onToggle={() => {}} />
      );

      expect(screen.getByText('Progresso no tempo')).toBeTruthy();
      // "Entrada" and "Discussão" appear multiple times (in badge and in timeline), so use getAllByText
      expect(screen.getAllByText('Entrada').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Discussão').length).toBeGreaterThan(0);
    });

    it('should show duration in days', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={true} onToggle={() => {}} />
      );

      // The initiative spans from Jan 15 to Mar 20, which is ~65 days
      expect(screen.getByText(/\d+ dias? entre a primeira/)).toBeTruthy();
    });

    it('should display initiative type correctly', () => {
      render(
        <InitiativeRow
          initiative={createMockInitiative({ IniTipo: 'P' })}
          isExpanded={true}
          onToggle={() => {}}
        />
      );

      expect(screen.getByText('Tipo')).toBeTruthy();
      expect(screen.getByText('Proposta de Lei')).toBeTruthy();
    });

    it('should render Latest Update section when expanded', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={true} onToggle={() => {}} />
      );

      expect(screen.getByText('Data da última fase registada')).toBeTruthy();
    });

    it('should render Current Responsible when available', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={true} onToggle={() => {}} />
      );

      expect(screen.getByText('Responsável atual')).toBeTruthy();
      expect(screen.getByText('Comissão de Economia')).toBeTruthy();
    });

    it('should not render Current Responsible when not available', () => {
      const initiative = createMockInitiative();
      initiative.latestEvent.Responsavel = undefined;

      render(<InitiativeRow initiative={initiative} isExpanded={true} onToggle={() => {}} />);

      expect(screen.queryByText('Responsável atual')).toBeNull();
    });

    it('should render Latest Observations when available', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={true} onToggle={() => {}} />
      );

      expect(screen.getByText('Últimas observações')).toBeTruthy();
      expect(screen.getByText('Latest observation')).toBeTruthy();
    });

    it('should not render Latest Observations when not available', () => {
      const initiative = createMockInitiative();
      initiative.latestEvent.Observacoes = undefined;

      render(<InitiativeRow initiative={initiative} isExpanded={true} onToggle={() => {}} />);

      expect(screen.queryByText('Últimas observações')).toBeNull();
    });
  });

  describe('voting phases', () => {
    it('should display voting icon when initiative has voting phases', () => {
      const initiativeWithVoting = createMockInitiative({
        IniEventos: [
          {
            OevId: 'evt-1',
            DataFase: new Date('2024-01-15'),
            CodigoFase: 'VOTE',
            Fase: 'Votação na generalidade',
            Observacoes: '',
          },
        ],
      });

      render(
        <InitiativeRow initiative={initiativeWithVoting} isExpanded={false} onToggle={() => {}} />
      );
      const votingIcon = screen.queryByTitle('Tem fases de votação');
      expect(votingIcon).toBeTruthy();
    });

    it('should render Voting Information section when expanded and has voting phases', () => {
      const initiativeWithVoting = createMockInitiative({
        IniEventos: [
          {
            OevId: 'evt-1',
            DataFase: new Date('2024-01-15'),
            CodigoFase: 'VOTE',
            Fase: 'Votação na generalidade',
            Observacoes: 'Voting observation',
          },
        ],
        latestEvent: {
          OevId: 'evt-1',
          DataFase: new Date('2024-01-15'),
          CodigoFase: 'VOTE',
          Fase: 'Votação na generalidade',
          Observacoes: '',
        },
      });

      render(
        <InitiativeRow initiative={initiativeWithVoting} isExpanded={true} onToggle={() => {}} />
      );

      expect(screen.getByText('Informação de votação')).toBeTruthy();
      expect(screen.getByText('Fases de votação')).toBeTruthy();
      expect(screen.getAllByText('Votação na generalidade').length).toBeGreaterThan(0);
    });

    it('should not render Voting Information when no voting phases', () => {
      render(
        <InitiativeRow initiative={createMockInitiative()} isExpanded={true} onToggle={() => {}} />
      );

      expect(screen.queryByText('Informação de votação')).toBeNull();
    });
  });

  describe('long running initiatives', () => {
    it('should display clock icon for initiatives running longer than 180 days', () => {
      const longRunningInitiative = createMockInitiative({
        IniEventos: [
          {
            OevId: 'evt-1',
            DataFase: new Date('2023-01-01'),
            CodigoFase: 'FASE1',
            Fase: 'Entrada',
            Observacoes: '',
          },
        ],
        latestEvent: {
          OevId: 'evt-2',
          DataFase: new Date('2024-01-01'), // ~365 days later
          CodigoFase: 'FASE2',
          Fase: 'Discussão',
          Observacoes: '',
        },
      });

      render(
        <InitiativeRow initiative={longRunningInitiative} isExpanded={false} onToggle={() => {}} />
      );
      const clockIcon = screen.queryByTitle('Entre a primeira e a última fase registada');
      expect(clockIcon).toBeTruthy();
    });

    it('should show "longer than usual" text when expanded', () => {
      const longRunningInitiative = createMockInitiative({
        IniEventos: [
          {
            OevId: 'evt-1',
            DataFase: new Date('2023-01-01'),
            CodigoFase: 'FASE1',
            Fase: 'Entrada',
            Observacoes: '',
          },
        ],
        latestEvent: {
          OevId: 'evt-2',
          DataFase: new Date('2024-01-01'),
          CodigoFase: 'FASE2',
          Fase: 'Discussão',
          Observacoes: '',
        },
      });

      render(
        <InitiativeRow initiative={longRunningInitiative} isExpanded={true} onToggle={() => {}} />
      );

      expect(screen.getByText('Mais de 180 dias')).toBeTruthy();
      // A count, never a verdict on how long is normal
      expect(screen.queryByText(/habitual/)).toBeNull();
    });

    it('states the days without judging them', () => {
      const quickInitiative = createMockInitiative({
        IniEventos: [
          {
            OevId: 'evt-1',
            DataFase: new Date('2024-01-01'),
            CodigoFase: 'FASE1',
            Fase: 'Entrada',
            Observacoes: '',
          },
        ],
        latestEvent: {
          OevId: 'evt-2',
          DataFase: new Date('2024-01-15'), // 14 days later
          CodigoFase: 'FASE2',
          Fase: 'Conclusão',
          Observacoes: '',
        },
      });

      render(<InitiativeRow initiative={quickInitiative} isExpanded={true} onToggle={() => {}} />);

      expect(screen.getByText('14 dias entre a primeira e a última fase registada')).toBeTruthy();
      expect(screen.queryByText(/rápida/)).toBeNull();
    });
  });

  describe('user interactions', () => {
    it('toggles from the title button', () => {
      const handleToggle = vi.fn(() => {});
      render(
        <InitiativeRow
          initiative={createMockInitiative()}
          isExpanded={false}
          onToggle={handleToggle}
        />
      );

      fireEvent.click(titleButton());

      expect(handleToggle).toHaveBeenCalledTimes(1);
      expect(handleToggle).toHaveBeenCalledWith('init-123');
    });

    it('does not toggle from the «Detalhes» link', () => {
      const handleToggle = vi.fn(() => {});
      render(
        <InitiativeRow
          initiative={createMockInitiative()}
          isExpanded={false}
          onToggle={handleToggle}
        />
      );

      fireEvent.click(screen.getByText('Detalhes'));

      expect(handleToggle).toHaveBeenCalledTimes(0);
    });
  });

  describe('event observations', () => {
    it('should render event observations in timeline when available', () => {
      const initiativeWithObservations = createMockInitiative({
        IniEventos: [
          {
            OevId: 'evt-1',
            DataFase: new Date('2024-01-15'),
            CodigoFase: 'FASE1',
            Fase: 'Entrada',
            Observacoes: 'Initial observation text',
          },
        ],
        latestEvent: {
          OevId: 'evt-1',
          DataFase: new Date('2024-01-15'),
          CodigoFase: 'FASE1',
          Fase: 'Entrada',
          Observacoes: 'Initial observation text',
        },
      });

      render(
        <InitiativeRow
          initiative={initiativeWithObservations}
          isExpanded={true}
          onToggle={() => {}}
        />
      );

      expect(screen.getAllByText('Initial observation text').length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('edge cases', () => {
    it('should handle initiative with only one event', () => {
      const singleEventInitiative = createMockInitiative({
        IniEventos: [
          {
            OevId: 'evt-1',
            DataFase: new Date('2024-01-15'),
            CodigoFase: 'FASE1',
            Fase: 'Entrada',
            Observacoes: '',
          },
        ],
        latestEvent: {
          OevId: 'evt-1',
          DataFase: new Date('2024-01-15'),
          CodigoFase: 'FASE1',
          Fase: 'Entrada',
          Observacoes: '',
        },
      });

      render(
        <InitiativeRow initiative={singleEventInitiative} isExpanded={true} onToggle={() => {}} />
      );

      // "Entrada" appears multiple times, so use getAllByText
      expect(screen.getAllByText('Entrada').length).toBeGreaterThan(0);
    });

    it('should handle initiative type that is not P', () => {
      render(
        <InitiativeRow
          initiative={createMockInitiative({ IniTipo: 'PJL' })}
          isExpanded={true}
          onToggle={() => {}}
        />
      );

      expect(screen.getByText('PJL')).toBeTruthy();
    });

    it('should handle Date objects in event dates', () => {
      const initiative = createMockInitiative();
      // Dates are already Date objects from the mock

      render(<InitiativeRow initiative={initiative} isExpanded={true} onToggle={() => {}} />);

      // Should render without errors - dates should be formatted
      expect(screen.getByText('Progresso no tempo')).toBeTruthy();
    });
  });
});
