import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartyStats } from '@/lib/supabase';
import { usePartyStats } from '@/services/parties';
import { useDeputiesByParty } from '@/services/reportCard';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { PartyPage } from './PartyPage';

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
// Site navigation, like the menu and the footer: its «Perguntas ao Governo» link is not a figure.
vi.mock('@/components/layout/SectionTabs', () => ({ SectionTabs: () => null }));
vi.mock('@/components/LegislatureBadge', () => ({ LegislatureBadge: () => null }));
vi.mock('@/components/ReportCard/PartyDeputyList', () => ({ PartyDeputyList: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/services/parties', () => ({ usePartyStats: vi.fn() }));
vi.mock('@/services/reportCard', () => ({ useDeputiesByParty: vi.fn() }));

const partido: PartyStats = {
  id: 'pa',
  acronym: 'PA',
  name: 'Partido Alfa',
  color: '#ff8800',
  deputy_count: 78,
  avg_attendance_rate: 85.04,
  total_proposals: 120,
  total_interventions: 340,
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/partidos/pa']}>
      <Routes>
        <Route path="/partidos/:partySlug" element={<PartyPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('PartyPage — indicadores do partido', () => {
  beforeEach(() => {
    vi.mocked(useDeputiesByParty).mockReturnValue({
      data: [],
      isLoading: false,
    } as unknown as ReturnType<typeof useDeputiesByParty>);
  });

  function mockParties(parties: PartyStats[]) {
    vi.mocked(usePartyStats).mockReturnValue({
      data: parties,
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
    } as ReturnType<typeof usePartyStats>);
  }

  it('mostra deputados, iniciativas, intervenções e presenças médias', () => {
    mockParties([partido]);

    renderPage();

    expect(screen.getByText('78')).toBeTruthy();
    expect(screen.getByText('120')).toBeTruthy();
    expect(screen.getByText('340')).toBeTruthy();
    expect(screen.getByTestId('party-attendance').textContent).toBe(
      'Presenças em plenário (média)85,0 %'
    );
    expect(screen.queryByText('N/A')).toBeNull();
  });

  it('diz «sem dados» quando a vista não dá a média das presenças', () => {
    mockParties([{ ...partido, avg_attendance_rate: null }]);

    renderPage();

    expect(screen.getByTestId('party-attendance').textContent).toContain('sem dados');
    expect(screen.getByTestId('party-attendance').textContent).not.toContain('0');
  });

  it('não mostra pontos, posição entre partidos nem perguntas', () => {
    mockParties([{ ...partido, id: 'pb', acronym: 'PB', name: 'Partido Beta' }, partido]);

    const { container } = renderPage();

    expectNoScoreLanguage(container.textContent);
    expect(container.textContent).not.toMatch(/Perguntas/i);
  });

  it('separa um partido que não existe de uma ligação que falhou', () => {
    vi.mocked(usePartyStats).mockReturnValue({
      data: [{ ...partido, acronym: 'PB' }],
      isLoading: false,
    } as ReturnType<typeof usePartyStats>);
    const { unmount } = renderPage();
    expect(screen.getByRole('heading', { name: 'Partido não encontrado' })).toBeTruthy();
    unmount();

    const refetch = vi.fn();
    vi.mocked(usePartyStats).mockReturnValue({
      data: undefined,
      isError: true,
      refetch,
    } as unknown as ReturnType<typeof usePartyStats>);
    renderPage();
    expect(screen.queryByText(/não encontrado/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
