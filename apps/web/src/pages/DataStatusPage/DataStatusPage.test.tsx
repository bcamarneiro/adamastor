import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataStatusResult } from '@/services/dataStatus/useDataStatus';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import { DataStatusPage } from './DataStatusPage';

const mockStatus = vi.hoisted(() => ({
  data: undefined as DataStatusResult | undefined,
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
}));

const mockExportTable = vi.hoisted(() => vi.fn());

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/DataFreshnessBanner', () => ({ DataFreshnessBanner: () => null }));
vi.mock('@/components/SEO', () => ({
  SEO: () => null,
  SEO_CONFIGS: { dataStatus: { title: 'Estado dos dados', description: 'Teste' } },
}));
vi.mock('@/services/dataStatus/useDataStatus', () => ({
  useDataStatus: () => mockStatus,
}));
vi.mock('@/services/dataStatus/csvExport', async () => {
  const tables = await vi.importActual<typeof import('@/services/dataStatus/exportTables')>(
    '@/services/dataStatus/exportTables'
  );
  return {
    ...tables,
    exportPublicTableCsv: (...args: unknown[]) => mockExportTable(...args),
    exportFilteredVotesCsv: vi.fn(),
  };
});

function renderPage(corrections?: Parameters<typeof DataStatusPage>[0]['corrections']) {
  return render(
    <MemoryRouter>
      <DataStatusPage corrections={corrections} />
    </MemoryRouter>
  );
}

describe('DataStatusPage', () => {
  beforeEach(() => {
    mockStatus.isLoading = false;
    mockStatus.error = null;
    mockExportTable.mockReset();
    mockStatus.data = {
      syncRows: [
        {
          dataset: 'informacao_base',
          hash: 'h1',
          file_size: 566117,
          last_synced_at: new Date().toISOString(),
          last_changed_at: new Date().toISOString(),
        },
        {
          dataset: 'iniciativas',
          hash: 'h2',
          file_size: 107347682,
          last_synced_at: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
          last_changed_at: new Date(Date.now() - 96 * 3600 * 1000).toISOString(),
        },
      ],
      summary: {
        active_deputies_total: 230,
        deputies_total: 1446,
        parties_total: 10,
        districts_total: 22,
        initiatives_total: 2525,
        party_votes_total: 2540,
        plenary_meetings_total: 60,
        plenary_attendance_total: 13500,
        deputy_biographies_total: 215,
        deputy_roles_total: 42,
        deputy_party_history_total: 250,
        deputy_status_history_total: 410,
        latest_attendance_at: new Date(Date.now() - 25 * 24 * 3600 * 1000).toISOString(),
        latest_biography_at: new Date(Date.now() - 12 * 24 * 3600 * 1000).toISOString(),
        deputies_without_photo: 2,
        deputies_without_biography: 15,
        deputies_without_attendance: 4,
        initiatives_without_votes: 715,
        votes_without_party_detail: 4,
      },
    };
  });

  it('shows datasets, >48h and >10d stale notices (none on attendance), counted gaps, downloads, licence, and corrections', () => {
    const { container } = renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Estado dos dados' })).toBeInTheDocument();
    expect(screen.getByText(/Sem verificação há mais de 48 horas\./)).toBeInTheDocument();
    expect(
      screen.getByText(/Sem novos registos guardados há mais de 10 dias\./)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Esta data só muda quando há reuniões plenárias\./)
    ).toBeInTheDocument();
    expect(screen.getAllByText('Último registo guardado')).toHaveLength(2);
    // Only the 4 open-data file cards show "Última alteração do ficheiro"
    expect(screen.getAllByText('Última alteração do ficheiro')).toHaveLength(4);
    expect(screen.getAllByText('sem contagem')).toHaveLength(2);

    expect(screen.getByTestId('gap-count-deputies_without_photo')).toHaveTextContent('2 de 230');
    expect(screen.getByTestId('gap-count-votes_without_party_detail')).toHaveTextContent(
      '4 de 2540'
    );
    expect(
      screen.queryByText('Unanimidade ainda não marcada nos registos de votação')
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Licença MIT/)).toBeInTheDocument();
    expect(
      screen.getByText(/Vinte reuniões plenárias da XVII Legislatura gravadas como XVI/)
    ).toBeInTheDocument();

    expectNoGradeLetter(container);
    const fontesSection = container.querySelector('#fontes');
    const gapsSection = container.querySelector('#o-que-falta');
    expectNoScoreLanguage(fontesSection?.textContent);
    expectNoScoreLanguage(gapsSection?.textContent);
  });

  it('shows "sem dados" everywhere when summary is missing, never zero', () => {
    mockStatus.data = { syncRows: [], summary: null };
    renderPage();

    expect(screen.getByTestId('gap-count-deputies_without_photo')).toHaveTextContent('sem dados');
    expect(screen.getByTestId('gap-count-initiatives_without_votes')).toHaveTextContent(
      'sem dados'
    );
    expect(screen.getByTestId('gap-count-votes_without_party_detail')).toHaveTextContent(
      'sem dados'
    );
  });

  it('renders an empty state when there are no corrections', () => {
    renderPage([]);
    expect(screen.getByText('Ainda não há correções registadas.')).toBeInTheDocument();
  });

  it('triggers CSV export and announces exported row count and safety cap truncation', async () => {
    mockExportTable
      .mockResolvedValueOnce({ count: 10, truncated: false })
      .mockResolvedValueOnce({ count: 200000, truncated: true });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Descarregar CSV — Partidos/i }));
    await waitFor(() => {
      expect(screen.getByText(/Ficheiro pronto \(10 registos\)\./)).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Descarregar CSV — Presenças em plenário/i })
    );
    await waitFor(() => {
      expect(
        screen.getByText(/limite de segurança de 200\s?000 registos atingido/i)
      ).toBeInTheDocument();
    });
  });
});
