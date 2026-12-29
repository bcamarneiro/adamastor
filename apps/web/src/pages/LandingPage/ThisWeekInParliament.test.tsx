import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgendaEvent, AgendaSyncStatus, ThisWeekPlenaryResult } from '@/services/agenda';
import { ThisWeekInParliament } from './ThisWeekInParliament';

const mockState = vi.hoisted(() => ({
  week: {
    hasData: false,
    weekItems: [],
    nextPlenary: null,
    monday: '2026-12-28',
    sunday: '2027-01-03',
    todayIso: '2026-12-29',
    nowTimeLisbon: '12:00:00',
  } as ThisWeekPlenaryResult,
  isLoading: false,
  freshness: {
    lastSyncedAt: new Date('2026-12-29T07:00:00Z'),
    lastChangedAt: new Date('2026-12-29T07:00:00Z'),
    syncAgeDays: 0,
    isSyncStale: false,
    unchangedDays: 0,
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
      hasData: false,
      weekItems: [],
      nextPlenary: null,
      monday: '2026-12-28',
      sunday: '2027-01-03',
      todayIso: '2026-12-29',
      nowTimeLisbon: '12:00:00',
    };
    mockState.freshness = {
      lastSyncedAt: new Date('2026-12-29T07:00:00Z'),
      lastChangedAt: new Date('2026-12-29T07:00:00Z'),
      syncAgeDays: 0,
      isSyncStale: false,
      unchangedDays: 0,
      isStale: false,
    };
  });

  it('renders nothing when agenda_events has no rows for the current legislature, even if sync_state has a row', () => {
    // freshness.lastSyncedAt is populated, simulating an existing sync_state row on an empty table
    const { container } = render(
      <MemoryRouter>
        <ThisWeekInParliament />
      </MemoryRouter>
    );
    expect(container.firstChild).toBeNull();
  });

  it('shows current week plenaries with data date, source link, and link to /agenda', () => {
    mockState.week = {
      hasData: true,
      weekItems: [
        makePlenary({ external_id: 49025, event_date: '2027-01-06', subtitle: 'Reunião n.º 32' }),
        makePlenary({ external_id: 49024, event_date: '2027-01-07', subtitle: 'Reunião n.º 33' }),
      ],
      nextPlenary: null,
      monday: '2027-01-04',
      sunday: '2027-01-10',
      todayIso: '2027-01-07',
      nowTimeLisbon: '10:00:00',
    };
    mockState.freshness = {
      lastSyncedAt: new Date('2027-01-07T07:00:00Z'),
      lastChangedAt: new Date('2027-01-07T07:00:00Z'),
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
    expect(screen.getByText(/Dados verificados a 7 de janeiro de 2027/)).toBeInTheDocument();
    expect(screen.getByText('Plenário — Reunião n.º 32')).toBeInTheDocument();
    expect(screen.getByText('Plenário — Reunião n.º 33')).toBeInTheDocument();
    // Jan 6 plenary is marked as already held; Jan 7 is upcoming, so NOT all past
    expect(screen.getAllByText('Já realizada')).toHaveLength(1);
    expect(
      screen.queryByText(/Não há mais reuniões plenárias esta semana/)
    ).not.toBeInTheDocument();
  });

  it('on Saturday after this week plenaries passed, shows held plenaries and says "Não há mais reuniões plenárias esta semana"', () => {
    mockState.week = {
      hasData: true,
      weekItems: [
        makePlenary({ external_id: 49025, event_date: '2027-01-06', subtitle: 'Reunião n.º 32' }),
        makePlenary({ external_id: 49024, event_date: '2027-01-08', subtitle: 'Reunião n.º 34' }),
      ],
      nextPlenary: makePlenary({ external_id: 49028, event_date: '2027-01-13' }),
      monday: '2027-01-04',
      sunday: '2027-01-10',
      todayIso: '2027-01-09', // Saturday
      nowTimeLisbon: '14:00:00',
    };

    render(
      <MemoryRouter>
        <ThisWeekInParliament />
      </MemoryRouter>
    );

    expect(screen.getByText('Não há mais reuniões plenárias esta semana.')).toBeInTheDocument();
    expect(screen.getByText('Próximo plenário: 13 de janeiro de 2027')).toBeInTheDocument();
    expect(screen.getByText('Plenário — Reunião n.º 32')).toBeInTheDocument();
    expect(screen.getByText('Plenário — Reunião n.º 34')).toBeInTheDocument();
    expect(screen.getAllByText('Já realizada')).toHaveLength(2);
    expect(
      screen.queryByText(/Sem reuniões plenárias marcadas esta semana/)
    ).not.toBeInTheDocument();
  });

  it('says "Sem reuniões plenárias marcadas esta semana" only when Mon–Sun truly has none, plus stale notice when sync > 3 days old', () => {
    mockState.week = {
      hasData: true,
      weekItems: [],
      nextPlenary: makePlenary({ external_id: 49025, event_date: '2027-01-06' }),
      monday: '2026-12-28',
      sunday: '2027-01-03',
      todayIso: '2026-12-29',
      nowTimeLisbon: '12:00:00',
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

    expect(screen.getByText('Sem reuniões plenárias marcadas esta semana.')).toBeInTheDocument();
    expect(screen.getByText('Próximo plenário: 6 de janeiro de 2027')).toBeInTheDocument();
    expect(screen.getByTestId('landing-agenda-stale-notice')).toHaveTextContent(
      'Dados da agenda desatualizados.'
    );
  });
});
