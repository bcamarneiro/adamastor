import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
    syncAgeDays: 0,
    isSyncStale: false,
    unchangedDays: 1,
    isStale: false,
  } as AgendaSyncStatus,
  fullSummary: null as string | null,
  fetchWeekExport: vi.fn(),
  fetchFullSummary: vi.fn(),
  downloadIcs: vi.fn(),
}));

// The themes of each row are read apart from the list; these tests are about the list.
vi.mock('@/services/themes/useThemes', () => ({
  useRowThemes: () => new Map<string, string[]>(),
  useThemeFilterReady: () => false,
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
    useAgendaEventSummary: (_id: number, enabled: boolean) => ({
      data: enabled ? mockState.fullSummary : undefined,
      isLoading: false,
      error: null,
    }),
    fetchAgendaEventFullSummary: (...args: unknown[]) => mockState.fetchFullSummary(...args),
    fetchAgendaWeekForExport: (...args: unknown[]) => mockState.fetchWeekExport(...args),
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
    end_time: null,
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
    summary_excerpt: 'Discussão e votação do relatório sobre a Proposta de Resolução.',
    has_more_summary: false,
    initiative_external_ids: ['377509'],
    legislature: 'XVII',
    order_value: 0,
  },
  {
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
    summary_excerpt: 'ORDEM DO DIA 15:00 Fixação da Ordem do Dia…',
    has_more_summary: true,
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
      syncAgeDays: 0,
      isSyncStale: false,
      unchangedDays: 1,
      isStale: false,
    };
    mockState.fullSummary =
      'ORDEM DO DIA 15:00 Fixação da Ordem do Dia — ponto final da sessão plenária.';
    mockState.fetchWeekExport.mockReset();
    mockState.fetchWeekExport.mockResolvedValue(sampleEvents);
    mockState.fetchFullSummary.mockReset();
    mockState.fetchFullSummary.mockResolvedValue(mockState.fullSummary);
    mockState.downloadIcs.mockClear();
  });

  it('orders plenary first within a day then by time, labels Lisbon time, and links held initiatives', () => {
    renderPage();

    const headings = screen.getAllByRole('heading', { level: 3 }).map((el) => el.textContent);
    expect(headings).toEqual(['Plenário', 'Comissão de Defesa Nacional']);

    expect(screen.getByText('15:00 (hora de Lisboa)')).toBeInTheDocument();
    expect(screen.getByText('11:00 (hora de Lisboa)')).toBeInTheDocument();

    const heldLink = screen.getByRole('link', {
      name: /Projeto de Lei n\.º 850\/XVII\/2\.ª — Repõe isenção temporária de IVA/,
    });
    expect(heldLink).toHaveAttribute('href', '/initiatives/377454/details');

    const externalIni = screen.getByRole('link', { name: 'Iniciativa 999999 no parlamento.pt' });
    expect(externalIni).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=999999'
    );
  });

  it('expands full summary on demand via "Mostrar tudo" disclosure', () => {
    renderPage();

    const toggle = screen.getByRole('button', { name: 'Mostrar tudo' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/ponto final da sessão plenária/)).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Mostrar menos' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(screen.getByText(/ponto final da sessão plenária/)).toBeInTheDocument();
  });

  it('triggers single-event and full Mon-Sun week .ics downloads with dates in button label', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Guardar no calendário: Plenário' }));
    await waitFor(() => expect(mockState.downloadIcs).toHaveBeenCalledTimes(1));
    expect(mockState.downloadIcs.mock.calls[0][1]).toBe('agenda-parlamento-49025.ics');
    expect(mockState.downloadIcs.mock.calls[0][0]).toContain('TZID:Europe/Lisbon');
    expect(mockState.downloadIcs.mock.calls[0][0]).not.toContain('DTEND;TZID=Europe/Lisbon');

    const weekBtn = screen.getByRole('button', {
      name: /Guardar semana \(4 de jan – 10 de jan\) no calendário \(\.ics\)/,
    });
    fireEvent.click(weekBtn);

    await waitFor(() => expect(mockState.downloadIcs).toHaveBeenCalledTimes(2));
    expect(mockState.fetchWeekExport).toHaveBeenCalledWith(
      { type: null, committee: null, search: '' },
      '2027-01-04',
      '2027-01-10'
    );
    expect(mockState.downloadIcs.mock.calls[1][1]).toBe('agenda-parlamento-semana-2027-01-04.ics');
  });

  it('reports an error and never downloads a partial file when week export query fails', async () => {
    mockState.fetchWeekExport.mockRejectedValueOnce(new Error('network error'));
    renderPage();

    const weekBtn = screen.getByRole('button', {
      name: /Guardar semana \(4 de jan – 10 de jan\) no calendário \(\.ics\)/,
    });
    fireEvent.click(weekBtn);

    await waitFor(() =>
      expect(screen.getByTestId('agenda-week-export-error')).toHaveTextContent(
        'Não foi possível exportar a semana completa'
      )
    );
    expect(mockState.downloadIcs).not.toHaveBeenCalled();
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
      syncAgeDays: 0,
      isSyncStale: false,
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
      syncAgeDays: null,
      isSyncStale: false,
      unchangedDays: null,
      isStale: false,
    };

    renderPage();

    expect(screen.getByText('Sem dados de agenda disponíveis')).toBeInTheDocument();
    expect(screen.getAllByText('sem dados')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Guardar semana/ })).not.toBeInTheDocument();
  });
});
