import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DeputyPage } from './DeputyPage';

const mockDeputy = { current: null as unknown };
const mockError = { current: null as unknown };
const seoProps = vi.hoisted(() => ({ current: null as { description?: string } | null }));

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({
  SEO: (props: { description?: string }) => {
    seoProps.current = props;
    return null;
  },
  getDeputySchema: () => ({}),
}));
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
    expect(screen.queryByRole('button', { name: /Voltar ao inicio/ })).toBeNull();
  });

  it('diz «Voltar ao início» com acento', () => {
    mockDeputy.current = null;
    mockError.current = null;
    renderPage();

    expect(screen.getByRole('button', { name: 'Voltar ao início' })).toBeTruthy();
  });
});

const deputyBase = {
  id: '1',
  name: 'João Silva',
  photo_url: null,
  district_name: 'Lisboa',
};

describe('DeputyPage — descrição do perfil', () => {
  it('fecha o parêntese do partido na descrição que os motores de busca lêem', () => {
    mockDeputy.current = { ...deputyBase, party_acronym: 'PS' };
    mockError.current = null;
    renderPage();

    expect(seoProps.current?.description).toBe(
      'Perfil do deputado João Silva (PS). Presenças, votações do partido, propostas e intervenções, com dados oficiais do Parlamento.'
    );
  });

  it('diz «Independente» com parêntese fechado quando o deputado não tem partido', () => {
    mockDeputy.current = { ...deputyBase, party_acronym: null };
    mockError.current = null;
    renderPage();

    expect(seoProps.current?.description).toBe(
      'Perfil do deputado João Silva (Independente). Presenças, votações do partido, propostas e intervenções, com dados oficiais do Parlamento.'
    );
  });
});
