import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiplomaTimelineData } from '@/services/diplomas';
import { DECREE_SUMMARY, SECOND_VERSION_DECREE, VETOED_DECREE } from '@/test/mocks/decrees';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { DiplomaDetailPage } from './DiplomaDetailPage';

const mockDetail = vi.hoisted(() => ({
  data: undefined as DiplomaTimelineData | null | undefined,
  isFetching: false,
  isError: false,
  refetch: vi.fn(),
}));

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/SEO')>();
  return { ...actual, SEO: () => null };
});
vi.mock('@/services/diplomas', async () => {
  const helpers = await import('@/services/diplomas/diplomas');
  return {
    ...helpers,
    useDiplomaDetail: () => ({
      data: mockDetail.data,
      isFetching: mockDetail.isFetching,
      isError: mockDetail.isError,
      refetch: mockDetail.refetch,
    }),
  };
});

const mockDecrees = vi.hoisted(() => ({
  rows: [] as import('@/services/decrees').DecreeProcess[],
  summary: null as import('@/services/decrees').DecreeProcessSummary | null,
  totalCount: null as number | null,
  unavailable: false,
  lastFilter: null as string | null,
}));
vi.mock('@/services/decrees', async () => {
  const helpers = await import('@/services/decrees/decrees');
  return {
    ...helpers,
    useDecreeSummary: () => ({ data: mockDecrees.summary, isLoading: false }),
    useDecreesByDiploma: () => ({ data: mockDecrees.rows, isLoading: false }),
    useDecreesByInitiative: () => ({ data: mockDecrees.rows, isLoading: false }),
    useDecreesList: (filter: string | null) => {
      mockDecrees.lastFilter = filter;
      return {
        data: {
          pages: [
            {
              items: mockDecrees.rows,
              totalCount: mockDecrees.totalCount,
              unavailable: mockDecrees.unavailable,
            },
          ],
        },
        isLoading: false,
        error: null,
        hasNextPage: false,
        fetchNextPage: vi.fn(),
        isFetchingNextPage: false,
        refetch: vi.fn(),
      };
    },
  };
});

const FULL_TIMELINE: DiplomaTimelineData = {
  diploma: {
    external_id: '125303',
    type: 'Lei',
    type_code: 'L',
    number: '5-A',
    civil_year: 2026,
    session: 1,
    legislature: 17,
    title: 'Registo de Transparência da Representação de Interesses',
    text_url: 'https://app.parlamento.pt/doc.pdf',
    observations: null,
    is_published_dr: true,
    published_at: '2026-01-28',
    dr_number: '19',
    dr_type: 'DR I série',
    dr_url: 'http://data.dre.pt/eli/diario/1/19/2026/0/pt/html',
    dar_published_at: '2026-01-08',
    dar_number: '122',
    dar_url: 'https://debates.parlamento.pt/dar/122',
    decree_external_id: '125270',
    decree_number: '34',
    decree_year: 2026,
    activity_date: '2026-01-28',
    superseded_by_external_id: null,
    publications: [
      {
        date: '2026-01-28',
        number: '19',
        type: 'DR I série',
        type_code: 'M',
        is_dr: true,
        is_dar: false,
        supplement: null,
        observations: null,
        url: 'http://data.dre.pt/eli/diario/1/19/2026/0/pt/html',
      },
    ],
    diploma_initiatives: [
      {
        initiative_external_id: '315165',
        initiative_number: '46',
        initiative_type: 'J',
        initiative_text_url: 'https://app.parlamento.pt/ini.pdf',
      },
    ],
  },
  supersededBy: null,
  lastSyncedAt: '2026-12-29T07:00:00.000Z',
  initiatives: [
    {
      id: 'ini-uuid-1',
      external_id: '315165',
      title: 'Projeto de Lei de transparência',
      number: '46',
      type: 'Projeto de Lei',
      status: 'Lei',
      submitted_at: '2025-07-01',
    },
  ],
  votes: [
    {
      external_id: 'V-9001',
      initiative_id: 'ini-uuid-1',
      session_number: 40,
      voted_at: '2025-12-19',
      result: 'approved',
      is_unanimous: false,
      parties_favor: ['PSD', 'PS'],
      parties_against: [],
      parties_abstain: ['CH'],
    },
  ],
};

function renderPage(path = '/diplomas/125303') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/diplomas/:diplomaId" element={<DiplomaDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('DiplomaDetailPage', () => {
  beforeEach(() => {
    mockDecrees.rows = [];
    mockDecrees.summary = null;
    mockDecrees.totalCount = null;
    mockDecrees.unavailable = false;
    mockDetail.data = FULL_TIMELINE;
    mockDetail.isFetching = false;
    mockDetail.isError = false;
    mockDetail.refetch = vi.fn();
  });

  it('renders the 4-step timeline with DAR wording, sync date, official source, and links', () => {
    const { container } = renderPage();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Registo de Transparência da Representação de Interesses',
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Publicação no Diário da Assembleia da República' })
    ).toBeInTheDocument();
    expect(screen.getByText('20 dias entre a votação final e o DAR')).toBeInTheDocument();
    expect(screen.getByText('40 dias desde a votação final')).toBeInTheDocument();
    expect(screen.getByText('Decreto da Assembleia da República n.º 34/2026')).toBeInTheDocument();
    expect(screen.getAllByText(/29 de dezembro de 2026/).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole('link', { name: 'Diplomas Aprovados no parlamento.pt' }).length
    ).toBeGreaterThanOrEqual(1);

    expect(screen.getByRole('link', { name: 'Projeto de Lei de transparência' })).toHaveAttribute(
      'href',
      '/initiatives/315165/details'
    );
    expect(
      screen.getByRole('link', { name: '19/12/2025 — Aprovado (reunião n.º 40)' })
    ).toHaveAttribute('href', '/votacoes/V-9001');
    expect(screen.getByRole('link', { name: 'Ver no Diário da Assembleia' })).toHaveAttribute(
      'href',
      'https://debates.parlamento.pt/dar/122'
    );

    expect(container.textContent).not.toMatch(/em Parlamento/i);
    expectNoScoreLanguage(container.textContent);
  });

  it('gives distinct accessible link names when multiple votes share date and result (WCAG 2.4.4)', () => {
    mockDetail.data = {
      ...FULL_TIMELINE,
      votes: [
        {
          external_id: 'V-9001',
          initiative_id: 'ini-uuid-1',
          session_number: 40,
          voted_at: '2025-12-19',
          result: 'approved',
          is_unanimous: false,
          parties_favor: ['PSD', 'PS'],
          parties_against: [],
          parties_abstain: [],
        },
        {
          external_id: 'V-9002',
          initiative_id: 'ini-uuid-1',
          session_number: 40,
          voted_at: '2025-12-19',
          result: 'approved',
          is_unanimous: false,
          parties_favor: ['PSD', 'PS'],
          parties_against: [],
          parties_abstain: [],
        },
      ],
    };

    renderPage();

    const first = screen.getByRole('link', {
      name: '1.ª votação — 19/12/2025 — Aprovado (reunião n.º 40)',
    });
    const second = screen.getByRole('link', {
      name: '2.ª votação — 19/12/2025 — Aprovado (reunião n.º 40)',
    });
    expect(first).toHaveAttribute('href', '/votacoes/V-9001');
    expect(second).toHaveAttribute('href', '/votacoes/V-9002');
  });

  it('shows «sem dados» with an explicit note when DAR date is after DR date (never negative)', () => {
    mockDetail.data = {
      ...FULL_TIMELINE,
      diploma: {
        ...FULL_TIMELINE.diploma,
        external_id: '105161',
        type: 'Resolução da Assembleia da República',
        type_code: 'A',
        number: '172',
        civil_year: 2025,
        published_at: '2025-11-04',
        dar_published_at: '2025-11-05',
      },
      votes: [],
    };

    renderPage('/diplomas/105161');

    expect(
      screen.getByText(
        'Intervalo DAR → DR: sem dados (o DAR foi publicado após o Diário da República)'
      )
    ).toBeInTheDocument();
  });

  it('shows «sem dados» for missing timeline steps on an unpublished diploma', () => {
    mockDetail.data = {
      diploma: {
        ...FULL_TIMELINE.diploma,
        external_id: '125331',
        type: 'Resolução',
        type_code: 'R',
        number: null,
        is_published_dr: false,
        published_at: null,
        dr_number: null,
        dr_type: null,
        dr_url: null,
        dar_published_at: null,
        dar_number: null,
        dar_url: null,
        decree_external_id: null,
        decree_number: null,
        decree_year: null,
        publications: [],
        diploma_initiatives: [],
      },
      supersededBy: null,
      lastSyncedAt: null,
      initiatives: [],
      votes: [],
    };

    renderPage('/diplomas/125331');

    expect(screen.getAllByText(/sem dados/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText(/Sem publicação em Diário da República registada/)).toBeInTheDocument();
  });

  it('links to the superseding Law and excludes later re-votes on an earlier Decreto', () => {
    mockDetail.data = {
      ...FULL_TIMELINE,
      diploma: {
        ...FULL_TIMELINE.diploma,
        external_id: '125270',
        type: 'Decreto da Assembleia da República',
        type_code: 'D',
        number: '34',
        is_published_dr: false,
        published_at: null,
        dar_published_at: '2026-01-08',
        superseded_by_external_id: '125303',
      },
      supersededBy: {
        external_id: '125303',
        type: 'Lei',
        number: '5-A',
        civil_year: 2026,
        title: 'Registo de Transparência da Representação de Interesses',
        is_published_dr: true,
        published_at: '2026-01-28',
        dar_published_at: '2026-01-08',
      },
      votes: [
        ...FULL_TIMELINE.votes,
        {
          external_id: 'V-LATER',
          initiative_id: 'ini-uuid-1',
          session_number: 80,
          voted_at: '2026-03-15',
          result: 'approved',
          is_unanimous: false,
          parties_favor: ['PSD'],
          parties_against: [],
          parties_abstain: [],
        },
      ],
    };

    renderPage('/diplomas/125270');

    expect(screen.getByRole('link', { name: 'Lei n.º 5-A/2026' })).toHaveAttribute(
      'href',
      '/diplomas/125303'
    );
    expect(screen.queryByRole('link', { name: /15\/03\/2026/ })).not.toBeInTheDocument();
  });

  it('renders 404 when diploma is not found and error state with retry on failure', () => {
    mockDetail.data = null;
    const { unmount } = renderPage('/diplomas/desconhecido');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Este número não vem na lista' })
    ).toBeInTheDocument();
    unmount();

    mockDetail.data = undefined;
    mockDetail.isError = true;
    renderPage('/diplomas/125303');
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar este diploma.');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(mockDetail.refetch).toHaveBeenCalledTimes(1);
  });

  describe('Depois da votação', () => {
    it('shows the steps of every decree in the chain of this diploma', () => {
      mockDetail.data = FULL_TIMELINE;
      mockDecrees.summary = DECREE_SUMMARY;
      mockDecrees.rows = [VETOED_DECREE, SECOND_VERSION_DECREE];
      const { container } = renderPage();

      const section = screen
        .getByRole('heading', { level: 2, name: 'Depois da votação' })
        .closest('section') as HTMLElement;
      expect(within(section).getAllByTestId('decree-process')).toHaveLength(2);
      expect(section).toHaveTextContent('Decreto da Assembleia da República n.º 17/XVII');
      expect(section).toHaveTextContent('Veto (Receção)');
      expect(section).toHaveTextContent(
        'O registo refere: Acórdão do Tribunal Constitucional n.º 1133/2025'
      );
      expect(section).toHaveTextContent('Decreto da Assembleia da República n.º 48/XVII');
      expect(section).toHaveTextContent('Dados atualizados a 30 de dezembro de 2026');
      expect(section).toHaveTextContent('XVII Legislatura');
      expect(
        within(section).getAllByRole('link', { name: /Iniciativa 315160 no parlamento.pt/ })[0]
      ).toHaveAttribute(
        'href',
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=315160'
      );
      expectNoScoreLanguage(container.textContent);
    });

    it('says «sem dados» for a law with no steps in the file', () => {
      mockDetail.data = FULL_TIMELINE;
      renderPage();
      const section = screen
        .getByRole('heading', { level: 2, name: 'Depois da votação' })
        .closest('section') as HTMLElement;
      expect(section).toHaveTextContent(
        'sem dados (o ficheiro oficial de iniciativas não regista passos depois da votação para este diploma).'
      );
      expect(section).toHaveTextContent('Dados atualizados a sem dados');
    });

    it('leaves the section out of acts that are never sent for promulgation', () => {
      mockDetail.data = {
        ...FULL_TIMELINE,
        diploma: { ...FULL_TIMELINE.diploma, type: 'Resolução da Assembleia da República' },
      };
      renderPage();
      expect(screen.queryByRole('heading', { name: 'Depois da votação' })).toBeNull();
    });
  });
});
