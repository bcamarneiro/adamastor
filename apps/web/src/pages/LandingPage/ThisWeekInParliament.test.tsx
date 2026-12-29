import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgendaEvent, AgendaSyncStatus, ThisWeekPlenaryResult } from '@/services/agenda';
import { ThisWeekInParliament } from './ThisWeekInParliament';

const mockState = vi.hoisted(() => ({
  week: {
    weekItems: [],
    nextPlenary: null,
    monday: '2026-12-28',
    sunday: '2027-01-03',
    missingTable: false,
  } as ThisWeekPlenaryResult,
  isLoading: false,
  freshness: {
    lastSyncedAt: null,
    lastChangedAt: null,
    syncAgeDays: null,
    isSyncStale: false,
    unchangedDays: null,
    isStale: false,
  } as AgendaSyncStatus,
}));

vi.mock('@/lib/supabase', () => ({ supabase: {} }));

vi.mock('@/services/agenda', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/agenda')>();
  return {
    ...actual,
    useThisWeekPlenary: () => ({
      data: mockState.week,
      isLoading: mockState.isLoading,
    }),
    useAgendaFreshness: () => ({
      status: mockState.freshness,
    }),
  };
});

function makePlenary(overrides: Partial<AgendaEvent>): AgendaEvent {
  return {
    external_id: 49025,
    event_date: '2027-01-06',
    end_date: '2027-01-06',
    start_time: '15:00:00',
    end_time: null,
    all_day: false,
    post_plenary: false,
    title: 'Plenário',
    subtitle: 'Reunião n.º 32',
    event_type: 'plenary',
    section: 'Plenário',
    committee: null,
    location: 'Plenário',
    meeting_number: '32',
    official_url: null,
    summary_excerpt: 'ORDEM DO DIA 15:00 Fixação da Ordem do Dia.',
    has_more_summary: false,
    initiative_external_ids: [],
    legislature: 'XVII',
    order_value: 0,
    ...overrides,
  };
}

describe('ThisWeekInParliament', () => {
  beforeEach(() => {
    mockState.isLoading = false;
    mockState.week = {
      weekItems: [],
      nextPlenary: null,
      monday: '2026-12-28',
      sunday: '2027-01-03',
      missingTable: false,
    };
    mockState.freshness = {
      lastSyncedAt: null,
      lastChangedAt: null,
      syncAgeDays: null,
      isSyncStale: false,
      unchangedDays: null,
      isStale: false,
    };
  });

  it('renders nothing when the agenda table is missing or completely empty', () => {
    const { container } = render(
      <MemoryRouter>
        <ThisWeekInParliament />
      </MemoryRouter>
    );
    expect(container.firstChild).toBeNull();
  });

  it('shows current week plenaries with data date, source link, and link to /agenda', () => {
    mockState.week = {
      weekItems: [
        makePlenary({ external_id: 49025, event_date: '2027-01-06', subtitle: 'Reunião n.º 32' }),
        makePlenary({ external_id: 49024, event_date: '2027-01-07', subtitle: 'Reunião n.º 33' }),
      ],
      nextPlenary: null,
      monday: '2027-01-04',
      sunday: '2027-01-10',
      missingTable: false,
    };
    mockState.freshness = {
      lastSyncedAt: new Date('2027-01-04T07:00:00Z'),
      lastChangedAt: new Date('2027-01-04T07:00:00Z'),
      syncAgeDays: 0,
      isSyncStale: false,
      unchangedDays: 0,
      isStale: false,
    };

    render(
      <MemoryRouter>
        <ThisWeekInParliament />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Esta semana no Parlamento' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver toda a agenda' })).toHaveAttribute(
      'href',
      '/agenda'
    );
    expect(screen.getByRole('link', { name: 'agenda.parlamento.pt' })).toHaveAttribute(
      'href',
      'https://agenda.parlamento.pt/'
    );
    expect(screen.getByText(/Dados verificados a 4 de janeiro de 2027/)).toBeInTheDocument();
    expect(screen.getByText('Plenário — Reunião n.º 32')).toBeInTheDocument();
    expect(screen.getByText('Plenário — Reunião n.º 33')).toBeInTheDocument();
  });

  it('shows empty state plus "Próximo plenário" and stale notice when current week has no plenary and sync is > 3 days old', () => {
    mockState.week = {
      weekItems: [],
      nextPlenary: makePlenary({ external_id: 49025, event_date: '2027-01-06' }),
      monday: '2026-12-28',
      sunday: '2027-01-03',
      missingTable: false,
    };
    mockState.freshness = {
      lastSyncedAt: new Date('2026-12-24T07:00:00Z'),
      lastChangedAt: new Date('2026-12-24T07:00:00Z'),
      syncAgeDays: 5,
      isSyncStale: true,
      unchangedDays: 5,
      isStale: false,
    };

    render(
      <MemoryRouter>
        <ThisWeekInParliament />
      </MemoryRouter>
    );

    expect(
      screen.getByText(
        /Não há sessões plenárias agendadas para esta semana \(28 de dez – 3 de jan\)/
      )
    ).toBeInTheDocument();
    expect(screen.getByText('Próximo plenário: 6 de janeiro de 2027')).toBeInTheDocument();
    expect(screen.getByTestId('landing-agenda-stale-notice')).toHaveTextContent(
      'Dados da agenda desatualizados.'
    );
  });
});
