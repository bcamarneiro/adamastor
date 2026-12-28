import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Deputy, PartyStats } from '@/lib/supabase';
import { usePartyStats } from '@/services/parties';
import { useDeputiesByParty } from '@/services/reportCard';
import { PartyPage } from './PartyPage';

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/LegislatureBadge', () => ({ LegislatureBadge: () => null }));
vi.mock('@/components/ReportCard/PartyDeputyList', () => ({ PartyDeputyList: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/services/parties', () => ({ usePartyStats: vi.fn() }));
vi.mock('@/services/reportCard', () => ({ useDeputiesByParty: vi.fn() }));

const partido = {
  id: 'psd',
  acronym: 'PSD',
  name: 'Partido Social Democrata',
  color: '#ff8800',
  deputy_count: 78,
  avg_work_score: 72.3,
  total_proposals: 120,
  total_interventions: 340,
  total_questions: 56,
} as unknown as PartyStats;

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/partidos/psd']}>
      <Routes>
        <Route path="/partidos/:partySlug" element={<PartyPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('PartyPage — pontuação e assiduidade em português', () => {
  beforeEach(() => {
    vi.mocked(useDeputiesByParty).mockReturnValue({
      data: [],
      isLoading: false,
    } as unknown as ReturnType<typeof useDeputiesByParty>);
  });

  it('diz «sem pontuação» e «sem dados» quando o partido não tem nota', () => {
    vi.mocked(usePartyStats).mockReturnValue({
      data: [{ ...partido, avg_work_score: null } as unknown as PartyStats],
      isLoading: false,
      error: null,
    } as ReturnType<typeof usePartyStats>);

    renderPage();

    expect(screen.getAllByText('sem pontuação').length).toBeGreaterThan(0);
    expect(screen.getByText('sem dados')).toBeTruthy();
    expect(screen.queryByText('N/A')).toBeNull();
  });

  it('mostra a nota e a presença média dos deputados', () => {
    vi.mocked(usePartyStats).mockReturnValue({
      data: [partido],
      isLoading: false,
      error: null,
    } as ReturnType<typeof usePartyStats>);
    vi.mocked(useDeputiesByParty).mockReturnValue({
      data: [
        { id: 'a', attendance_rate: 90 },
        { id: 'b', attendance_rate: 80 },
      ] as unknown as Deputy[],
      isLoading: false,
    } as ReturnType<typeof useDeputiesByParty>);

    renderPage();

    expect(screen.getByText('72.3')).toBeTruthy();
    expect(screen.getByText('85.0%')).toBeTruthy();
    expect(screen.queryByText('N/A')).toBeNull();
  });
});
