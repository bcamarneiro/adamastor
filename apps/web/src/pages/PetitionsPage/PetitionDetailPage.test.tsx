import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PetitionDetailResult } from '@/services/petitions';
import { pathSources, resetPathSources } from '@/test/mocks/proposalPath';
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

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
// The path asks for its records on its own: here they come from `pathSources`.
vi.mock('@/services/proposalPath/useProposalPath', async () => {
  const { fakeUseProposalPath } = await import('@/test/mocks/proposalPath');
  return { useProposalPath: fakeUseProposalPath };
});
vi.mock('@/services/decrees/useDecrees', () => ({
  useDecreeSummary: () => ({ data: null, isLoading: false }),
}));
vi.mock('@/services/votes/useRecentVotes', () => ({
  useVoteParties: () => ({ data: ['PS', 'PSD'] }),
}));
// The theme labels fetch on their own and have their own test.
vi.mock('@/components/Themes/ThemeLabels', () => ({ ThemeLabels: () => null }));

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
          title: 'Audição em 2026-03-25 com Associação Exemplo',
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
    resetPathSources();
    pathSources.initiatives = [
      {
        external_id: '377432',
        title: 'Recomenda ao Governo medidas de proteção animal',
        number: '101/XVII/1',
        type: 'Projeto de Resolução',
        status: 'Aprovado',
        submitted_at: '2026-05-04',
        votes: [],
      },
    ];
    pathSources.petitions = [
      {
        external_id: '34251',
        number: '24',
        session: '1',
        legislature_roman: 'XVII',
        subject: 'Medidas de proteção animal no concelho',
        entered_at: '2025-07-16',
        originated_initiative_external_ids: ['377432', '999999'],
      },
    ];
    mockUsePetitionDetail.mockReturnValue({
      data: sampleDetail,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('mostra a cronologia com dias decorridos e o texto oficial', () => {
    renderDetail();

    expect(screen.getByTestId('petition-timeline')).toHaveTextContent(
      'Entrada na Assembleia da República'
    );
    expect(screen.getByTestId('petition-timeline')).toHaveTextContent('2 dias depois');
    expect(screen.getByTestId('petition-timeline')).toHaveTextContent('Audição em comissão');
    expect(screen.getByTestId('petition-timeline')).toHaveTextContent(
      'Audição com Associação Exemplo'
    );
    expect(screen.getByTestId('petition-timeline')).not.toHaveTextContent('2026-03-25');
    expect(screen.getByTestId('petition-timeline')).toHaveTextContent('Debate em plenário');

    expect(
      screen.getByRole('link', { name: 'Ler texto oficial da petição (PDF)' })
    ).toHaveAttribute('href', 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=texto');
  });

  it('abre com o percurso de cada iniciativa a que a petição deu origem', () => {
    renderDetail();

    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent(
      'O percurso desta proposta'
    );
    expect(pathSources.lastInput?.initiativeIds).toEqual(['377432', '999999']);

    const groups = screen.getAllByTestId('path-group');
    expect(groups).toHaveLength(2);
    const known = groups[0] as HTMLElement;
    expect(
      within(known).getByRole('heading', {
        level: 3,
        name: 'Recomenda ao Governo medidas de proteção animal',
      })
    ).toBeInTheDocument();
    expect(known).toHaveTextContent('Projeto de Resolução n.º 101/XVII/1');
    expect(known).toHaveTextContent('Última fase registada: Aprovado');
    // The petition is the step of this page: marked, and not a link to itself.
    const current = known.querySelector('[aria-current="step"]');
    expect(current).toHaveTextContent('Petição que deu origem à iniciativa');
    expect(known.querySelector('a[href="/peticoes/34251"]')).toBeNull();
    expect(
      within(known).getByRole('link', { name: /^Entrada na Assembleia da República/ })
    ).toHaveAttribute('href', '/initiatives/377432/details');

    // An initiative we do not hold is named as such, with the official record.
    const unknown = groups[1] as HTMLElement;
    expect(unknown).toHaveTextContent('Sem registo desta iniciativa nos nossos dados.');
    expect(within(unknown).getByRole('link', { name: /^Ver no parlamento.pt/ })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=999999'
    );
    expect(unknown.querySelector('a[href="/initiatives/999999/details"]')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Iniciativas originadas' })).toBeNull();
  });

  it('diz numa frase quando a petição não deu origem a nenhuma iniciativa', () => {
    mockUsePetitionDetail.mockReturnValue({
      data: {
        ...sampleDetail,
        petition: { ...sampleDetail.petition, originated_initiative_external_ids: [] },
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    pathSources.initiatives = [];
    pathSources.petitions = [];

    renderDetail();

    expect(
      screen.getByText('O registo oficial não liga esta petição a nenhuma iniciativa.')
    ).toBeInTheDocument();
  });

  it('mantém o nome do peticionário desligado por omissão na página e nos metadados', () => {
    const { container } = renderDetail();

    expect(screen.queryByTestId('petition-author')).not.toBeInTheDocument();
    expect(screen.queryByText('Peticionário')).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent('Cidadão Exemplo Privado');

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
