import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DeputyPage } from './DeputyPage';

const mockDeputy = { current: null as unknown };
const mockError = { current: null as unknown };

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null, getDeputySchema: () => ({}) }));
vi.mock('@/components/ReportCard/ReportCardDetail', () => ({ ReportCardDetail: () => null }));
vi.mock('@/components/ReportCard/ShareButton', () => ({ ShareButton: () => null }));
vi.mock('@/components/Votes/PartyVotesList', () => ({ PartyVotesList: () => null }));
vi.mock('@/services/reportCard/useDeputyExtendedInfo', () => ({
  useDeputyExtendedInfo: () => ({ data: null }),
}));
vi.mock('@/services/reportCard/useNationalAverages', () => ({
  useNationalAverages: () => ({ data: null }),
}));
vi.mock('@/services/reportCard/useDeputyDetail', () => ({
  useDeputyDetail: () => ({
    data: mockDeputy.current,
    isLoading: false,
    error: mockError.current,
  }),
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/deputado/1']}>
      <Routes>
        <Route path="/deputado/:deputyId" element={<DeputyPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('DeputyPage — deputado não encontrado', () => {
  it('mostra o título com acento quando o deputado não existe', () => {
    mockDeputy.current = null;
    mockError.current = null;
    renderPage();

    expect(screen.getByRole('heading', { name: 'Deputado não encontrado' })).toBeTruthy();
  });

  it('não mostra a forma sem acento', () => {
    mockDeputy.current = null;
    mockError.current = null;
    renderPage();

    expect(screen.queryByText(/nao encontrado/)).toBeNull();
  });
});
