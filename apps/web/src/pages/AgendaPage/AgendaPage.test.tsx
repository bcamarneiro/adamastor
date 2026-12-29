import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgendaEvent, AgendaInitiativeRef, AgendaSyncStatus } from '@/services/agenda';
import { AgendaPage } from './AgendaPage';

const mockState = vi.hoisted(() => ({
  events: [] as AgendaEvent[],
  missingTable: false,
  committees: ['Comissão de Defesa Nacional', 'Comissão de Saúde'] as string[],
  initiatives: new Map<string, AgendaInitiativeRef>(),
  freshness: {
    lastSyncedAt: new Date('2026-12-29T07:00:00Z'),
    lastChangedAt: new Date('2026-12-28T07:00:00Z'),
    unchangedDays: 1,
    isStale: false,
  } as AgendaSyncStatus,
  downloadIcs: vi.fn(),
}));

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/components/DataFreshnessBanner', () => ({ DataFreshnessBanner: () => null }));

vi.mock('@/lib/ics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ics')>();
  return {
    ...actual,
    downloadIcs: (...args: unknown[]) => mockState.downloadIcs(...args),
  };
});

vi.mock('@/services/agenda', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/agenda')>();
  return {
    ...actual,
    useAgendaEvents: () => ({
      data: { pages: [{ events: mockState.events, missingTable: mockState.missingTable }] },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    }),
    useAgendaCommittees: () => ({ data: mockState.committees }),
    useAgendaFreshness: () => ({ status: mockState.freshness }),
    useAgendaInitiatives: () => ({ data: mockState.initiatives }),
  };
});

function renderPage(initialUrl = '/agenda') {
  return render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <AgendaPage />
    </MemoryRouter>
  );
}

const sampleEvents: AgendaEvent[] = [
  {
    external_id: 49042,
    event_date: '2027-01-06',
    end_date: '2027-01-06',
    start_time: '11:00:00',
    end_time: '23:59:00',
    all_day: false,
    post_plenary: false,
    title: 'Comissão de Defesa Nacional',
    subtitle: 'Reunião n.º 19',
    event_type: 'committee',
    section: 'Comissões Parlamentares',
    committee: 'Comissão de Defesa Nacional',
    location: 'Sala 3',
    meeting_number: '19',
    official_url: 'https://www.parlamento.pt/sites/com/XVIILeg/3CDN/Paginas/default.aspx',
    summary: 'Discussão e votação do relatório sobre a Proposta de Resolução.',
    initiative_external_ids: ['377509'],
    legislature: 'XVII',
    order_value: 0,
  },
  {
    external_id: 49025,
    event_date: '2027-01-06',
    end_date: '2027-01-06',
    start_time: '15:00:00',
    end_time: '23:59:00',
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
    summary: 'ORDEM DO DIA 15:00 Fixação da Ordem do Dia.',
    initiative_external_ids: ['377454', '999999'],
    legislature: 'XVII',
    order_value: 0,
  },
];

describe('AgendaPage', () => {
  beforeEach(() => {
    mockState.events = sampleEvents;
    mockState.missingTable = false;
    mockState.committees = ['Comissão de Defesa Nacional', 'Comissão de Saúde'];
    mockState.initiatives = new Map([
      [
        '377454',
        {
          external_id: '377454',
          type: 'Projeto de Lei',
          number: '850/XVII/2.ª',
          title: 'Repõe isenção temporária de IVA',
        },
      ],
    ]);
    mockState.freshness = {
      lastSyncedAt: new Date('2026-12-29T07:00:00Z'),
      lastChangedAt: new Date('2026-12-28T07:00:00Z'),
      unchangedDays: 1,
      isStale: false,
    };
    mockState.downloadIcs.mockClear();
  });

  it('orders plenary first within a day then by time, labels Lisbon time, and links held initiatives', () => {
    renderPage();

    const headings = screen.getAllByRole('heading', { level: 3 }).map((el) => el.textContent);
    expect(headings).toEqual(['Plenário', 'Comissão de Defesa Nacional']);

    expect(screen.getByText('15:00 (hora de Lisboa)')).toBeInTheDocument();
    expect(screen.getByText('11:00 (hora de Lisboa)')).toBeInTheDocument();

    // Held initiative links internally to /initiatives/:id/details
    const heldLink = screen.getByRole('link', {
      name: /Projeto de Lei n\.º 850\/XVII\/2\.ª — Repõe isenção temporária de IVA/,
    });
    expect(heldLink).toHaveAttribute('href', '/initiatives/377454/details');

    // Unheld initiative links externally to parlamento.pt
    const externalIni = screen.getByRole('link', { name: 'Iniciativa 999999 no parlamento.pt' });
    expect(externalIni).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=999999'
    );
  });

  it('triggers single-event and filtered-week .ics downloads', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Guardar no calendário: Plenário' }));
    expect(mockState.downloadIcs).toHaveBeenCalledTimes(1);
    expect(mockState.downloadIcs.mock.calls[0][1]).toBe('agenda-parlamento-49025.ics');
    expect(mockState.downloadIcs.mock.calls[0][0]).toContain('TZID:Europe/Lisbon');

    fireEvent.click(screen.getByRole('button', { name: 'Guardar semana no calendário (.ics)' }));
    expect(mockState.downloadIcs).toHaveBeenCalledTimes(2);
    expect(mockState.downloadIcs.mock.calls[1][1]).toMatch(/^agenda-parlamento-semana-/);
    expect((mockState.downloadIcs.mock.calls[1][0] as string).match(/BEGIN:VEVENT/g)).toHaveLength(
      2
    );
  });

  it('updates pressed state for type and period filters', () => {
    renderPage();

    const plenaryBtn = screen.getByRole('button', { name: 'Plenário' });
    const pastBtn = screen.getByRole('button', { name: 'Dias anteriores' });

    expect(plenaryBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(plenaryBtn);
    expect(plenaryBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(pastBtn);
    expect(pastBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows a clear stale notice when the agenda file has been unchanged for more than 7 days', () => {
    mockState.freshness = {
      lastSyncedAt: new Date('2026-12-29T07:00:00Z'),
      lastChangedAt: new Date('2026-12-18T07:00:00Z'),
      unchangedDays: 11,
      isStale: true,
    };

    renderPage();

    const notice = screen.getByTestId('agenda-stale-notice');
    expect(notice).toHaveTextContent('Ficheiro da agenda sem alterações há 11 dias.');
  });

  it('handles missing table cleanly with plain wording and no crash', () => {
    mockState.events = [];
    mockState.missingTable = true;
    mockState.freshness = {
      lastSyncedAt: null,
      lastChangedAt: null,
      unchangedDays: null,
      isStale: false,
    };

    renderPage();

    expect(screen.getByText('Sem dados de agenda disponíveis')).toBeInTheDocument();
    expect(screen.getAllByText('sem dados')).toHaveLength(2);
    expect(
      screen.queryByRole('button', { name: 'Guardar semana no calendário (.ics)' })
    ).not.toBeInTheDocument();
  });
});
