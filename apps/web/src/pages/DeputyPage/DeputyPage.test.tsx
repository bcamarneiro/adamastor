import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DeputyPage } from './DeputyPage';

const mockDeputy = { current: null as unknown };
const refetch = vi.fn();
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
vi.mock('@/components/Questions/DeputyQuestionsList', () => ({ DeputyQuestionsList: () => null }));
vi.mock('@/services/reportCard/useDeputyExtendedInfo', () => ({
  useDeputyExtendedInfo: () => ({ data: null }),
}));
vi.mock('@/services/reportCard/useDeputyInterests', () => ({
  useDeputyInterests: () => ({ data: null, isPending: false, refetch: vi.fn() }),
}));
vi.mock('@/services/reportCard/useDeputyDetail', () => ({
  useDeputyDetail: () => ({
    data: mockDeputy.current,
    isFetching: false,
    isError: mockError.current !== null,
    refetch,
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

  it('leva à lista de deputados, por link', () => {
    mockDeputy.current = null;
    mockError.current = null;
    renderPage();

    const all = screen.getByRole('link', { name: 'Ver todos os deputados' });
    expect(all.getAttribute('href')).toBe('/lista');
  });

  it('não diz que o deputado não existe quando foi a ligação que falhou', () => {
    mockDeputy.current = undefined;
    mockError.current = new Error('Failed to fetch');
    renderPage();

    expect(screen.queryByText(/não encontrado/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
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
      'Perfil do deputado João Silva (PS). Presenças, iniciativas e votações do partido, com dados oficiais do Parlamento.'
    );
  });

  it('diz «Independente» com parêntese fechado quando o deputado não tem partido', () => {
    mockDeputy.current = { ...deputyBase, party_acronym: null };
    mockError.current = null;
    renderPage();

    expect(seoProps.current?.description).toBe(
      'Perfil do deputado João Silva (Independente). Presenças, iniciativas e votações do partido, com dados oficiais do Parlamento.'
    );
  });
});
