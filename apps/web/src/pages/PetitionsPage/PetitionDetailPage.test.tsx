import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PetitionDetailResult } from '@/services/petitions';
import { PetitionDetailPage } from './PetitionDetailPage';

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/DataFreshnessBanner', () => ({ DataFreshnessBanner: () => null }));

const seoSpy = vi.fn();
vi.mock('@/components/SEO', () => ({
  SEO: (props: Record<string, unknown>) => {
    seoSpy(props);
    return null;
  },
}));

const mockUsePetitionDetail = vi.fn();
vi.mock('@/services/petitions/usePetitions', () => ({
  usePetitionDetail: (...args: unknown[]) => mockUsePetitionDetail(...args),
}));

const sampleDetail: PetitionDetailResult = {
  petition: {
    id: 'p-1',
    external_id: '34251',
    number: '24',
    session: '1',
    legislature: 17,
    legislature_roman: 'XVII',
    subject: 'Medidas de proteção animal no concelho',
    author: 'Cidadão Exemplo Privado',
    status: 'Concluída',
    entered_at: '2025-07-16',
    signatures: 23349,
    initial_signatures: null,
    text_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=texto',
    debate_at: '2026-12-18',
    archived_at: '2026-04-21',
    originated_initiative_external_ids: ['377432', '999999'],
    observations: null,
    documents: [
      {
        title: 'Texto final da petição',
        type: 'Texto final',
        date: '2025-07-23',
        url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=texto',
      },
    ],
    links: [],
  },
  steps: [
    {
      id: 's-1',
      petition_id: 'p-1',
      committee_external_id: '8453',
      committee_name: 'Comissão de Agricultura e Pescas',
      committee_number: '7',
      step_order: 0,
      status: 'Concluída',
      referred_at: '2025-07-18',
      admitted_at: '2025-09-09',
      reopened_at: '2025-09-09',
      sent_to_par_at: '2026-04-22',
      archived_at: '2026-04-21',
      hearings: [
        {
          id: '179934',
          date: '2026-03-25',
          title: 'Audição em comissão com peticionários',
          entities: null,
          type: null,
        },
      ],
      final_reports: [
        {
          date: '2026-04-21',
          vote_date: '2026-04-21',
          result: 'Aprovado',
          unanimous: true,
          title: 'Relatório final',
          url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=relatorio',
        },
      ],
      documents: [],
    },
  ],
  originatedInitiatives: [
    {
      external_id: '377432',
      number: '101/XVII/1',
      type: 'Projeto de Resolução',
      title: 'Recomenda ao Governo medidas de proteção animal',
      status: 'Aprovado',
    },
  ],
};

function renderDetail(path = '/peticoes/34251') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/peticoes/:petitionId" element={<PetitionDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('PetitionDetailPage', () => {
  beforeEach(() => {
    seoSpy.mockReset();
    mockUsePetitionDetail.mockReturnValue({
      data: sampleDetail,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('mostra a cronologia com dias decorridos, texto oficial e iniciativas originadas', () => {
    renderDetail();

    expect(screen.getByTestId('petition-timeline')).toHaveTextContent(
      'Entrada na Assembleia da República'
    );
    expect(screen.getByTestId('petition-timeline')).toHaveTextContent('2 dias depois');
    expect(screen.getByTestId('petition-timeline')).toHaveTextContent('Audição em comissão');
    expect(screen.getByTestId('petition-timeline')).toHaveTextContent('Debate em plenário');

    expect(
      screen.getByRole('link', { name: 'Ler texto oficial da petição (PDF)' })
    ).toHaveAttribute('href', 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=texto');

    const initiativeLink = screen.getByRole('link', {
      name: 'Recomenda ao Governo medidas de proteção animal',
    });
    expect(initiativeLink).toHaveAttribute('href', '/initiatives/377432/details');
    // Unmatched initiative ID still renders with an official Parliament link.
    expect(screen.getByText('Iniciativa n.º 999999')).toBeInTheDocument();
  });

  it('mostra o peticionário apenas na página da petição e nunca no título ou meta tags', () => {
    renderDetail();

    expect(screen.getByTestId('petition-author')).toHaveTextContent('Cidadão Exemplo Privado');

    const lastSeoCall = seoSpy.mock.calls[seoSpy.mock.calls.length - 1]?.[0] as Record<
      string,
      string
    >;
    expect(lastSeoCall.title).toBe('Petição n.º 24/XVII/1');
    expect(lastSeoCall.title).not.toContain('Cidadão Exemplo Privado');
    expect(lastSeoCall.description).not.toContain('Cidadão Exemplo Privado');
    expect(lastSeoCall.url).toBe('/peticoes/34251');
  });

  it('mostra estado de não encontrada quando não há dados ou a petição não existe', () => {
    mockUsePetitionDetail.mockReturnValue({
      data: null,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });

    renderDetail('/peticoes/999999');

    expect(screen.getByRole('heading', { name: 'Petição não encontrada' })).toBeInTheDocument();
  });
});
