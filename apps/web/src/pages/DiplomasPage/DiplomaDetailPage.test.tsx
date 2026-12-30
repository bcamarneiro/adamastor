import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiplomaTimelineData } from '@/services/diplomas';
import { DECREE_SUMMARY, SECOND_VERSION_DECREE, VETOED_DECREE } from '@/test/mocks/decrees';
import { pathSources, resetPathSources } from '@/test/mocks/proposalPath';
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

const mockDecreeSummary = vi.hoisted(() => ({
  current: null as import('@/services/decrees').DecreeProcessSummary | null,
}));
vi.mock('@/lib/supabase', () => ({ supabase: {} }));
// The path asks for its records on its own: here they come from `pathSources`.
vi.mock('@/services/proposalPath/useProposalPath', async () => {
  const { fakeUseProposalPath } = await import('@/test/mocks/proposalPath');
  return { useProposalPath: fakeUseProposalPath };
});
vi.mock('@/services/decrees/useDecrees', () => ({
  useDecreeSummary: () => ({ data: mockDecreeSummary.current, isLoading: false }),
}));
vi.mock('@/services/votes/useRecentVotes', () => ({
  useVoteParties: () => ({ data: ['PS', 'PSD', 'CH'] }),
}));
// The theme labels fetch on their own and have their own test.
vi.mock('@/components/Themes/ThemeLabels', () => ({ ThemeLabels: () => null }));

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
    resetPathSources();
    mockDecreeSummary.current = null;
    mockDetail.data = FULL_TIMELINE;
    mockDetail.isFetching = false;
    mockDetail.isError = false;
    mockDetail.refetch = vi.fn();
  });

  it('opens with the path of the proposal, with this diploma marked and everything else linked', () => {
    const { container } = renderPage();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Registo de Transparência da Representação de Interesses',
      })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent(
      'O percurso desta proposta'
    );
    // What the page had loaded is handed over: the initiative is not asked for again.
    expect(pathSources.lastInput?.initiativeIds).toEqual(['315165']);
    expect(pathSources.lastInput?.seedInitiatives?.[0]?.votes).toHaveLength(1);

    const path = screen.getByTestId('proposal-path');
    expect(
      within(path).getByRole('heading', { level: 3, name: 'Projeto de Lei de transparência' })
    ).toBeInTheDocument();
    const steps = Array.from(within(path).getByTestId('path-steps').children);
    expect(steps.map((el) => el.querySelector('p.font-semibold')?.textContent)).toEqual([
      expect.stringContaining('Entrada na Assembleia da República'),
      expect.stringContaining('Votação: Aprovado'),
      expect.stringContaining('Publicação no Diário da Assembleia da República'),
      expect.stringContaining('Publicação em Diário da República'),
    ]);
    expect(steps[0]?.querySelector('a')).toHaveAttribute('href', '/initiatives/315165/details');
    expect(steps[1]?.querySelector('a')).toHaveAttribute('href', '/votacoes/V-9001');
    expect(steps[1]).toHaveTextContent('Reunião n.º 40');
    // The decree has its own record; the law is the page being read.
    expect(steps[2]?.querySelector('a')).toHaveAttribute('href', '/diplomas/125270');
    expect(steps[2]).toHaveTextContent('Decreto da Assembleia da República n.º 34/2026');
    expect(steps[3]).toHaveAttribute('aria-current', 'step');
    expect(path.querySelector('a[href="/diplomas/125303"]')).toBeNull();

    expect(
      within(path).getByRole('link', { name: /^Ver no Diário da Assembleia da República/ })
    ).toHaveAttribute('href', 'https://debates.parlamento.pt/dar/122');
    expect(within(path).getByRole('link', { name: /^Texto da iniciativa/ })).toHaveAttribute(
      'href',
      'https://app.parlamento.pt/ini.pdf'
    );
    expect(within(path).getByRole('link', { name: 'PSD' })).toHaveAttribute(
      'href',
      '/partidos/psd'
    );

    expect(screen.queryByRole('heading', { name: 'Percurso do voto à lei' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Ver também' })).toBeNull();
    expect(container.textContent).not.toMatch(/em Parlamento/i);
    expectNoScoreLanguage(container.textContent);
  });

  it('keeps the dates, the intervals, the data date and the official source', () => {
    renderPage();

    const dates = screen.getByTestId('diploma-dates');
    const row = (label: string) => within(dates).getByText(label).closest('div') as HTMLElement;
    expect(row('Entrada da iniciativa')).toHaveTextContent('01/07/2025');
    expect(row('Votação final')).toHaveTextContent('19/12/2025');
    expect(row('Da votação final ao DAR')).toHaveTextContent('20 dias');
    expect(row('Publicação no Diário da Assembleia da República')).toHaveTextContent(
      '08/01/2026, DAR II série A n.º 122'
    );
    expect(row('Publicação em Diário da República')).toHaveTextContent(
      '28/01/2026, DR I série n.º 19'
    );
    expect(row('Do DAR ao DR')).toHaveTextContent('20 dias');
    expect(row('Da votação final ao DR')).toHaveTextContent('40 dias');
    expect(screen.getByRole('link', { name: 'DR I série n.º 19 (28/01/2026)' })).toHaveAttribute(
      'href',
      'http://data.dre.pt/eli/diario/1/19/2026/0/pt/html'
    );
    expect(screen.getAllByText(/29 de dezembro de 2026/).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole('link', { name: 'Diplomas Aprovados no parlamento.pt' }).length
    ).toBeGreaterThanOrEqual(1);
  });

  it('gives each vote of the same day and result its own step and address', () => {
    mockDetail.data = {
      ...FULL_TIMELINE,
      votes: [
        { ...(FULL_TIMELINE.votes[0] as DiplomaTimelineData['votes'][number]) },
        {
          ...(FULL_TIMELINE.votes[0] as DiplomaTimelineData['votes'][number]),
          external_id: 'V-9002',
          session_number: 41,
        },
      ],
    };

    renderPage();

    const path = screen.getByTestId('proposal-path');
    const voteLinks = Array.from(path.querySelectorAll('a[href^="/votacoes/"]'));
    expect(voteLinks.map((el) => el.getAttribute('href'))).toEqual([
      '/votacoes/V-9001',
      '/votacoes/V-9002',
    ]);
    expect(path).toHaveTextContent('Reunião n.º 40');
    expect(path).toHaveTextContent('Reunião n.º 41');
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
      screen.getByText('sem dados (o DAR foi publicado após o Diário da República)')
    ).toBeInTheDocument();
  });

  it('shows «sem dados» for missing dates on an unpublished diploma with no initiative', () => {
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
    // The diploma still has its own step, said to have no date and no initiative.
    const path = screen.getByTestId('proposal-path');
    expect(path).toHaveTextContent('Sem ligação a uma iniciativa desta página no registo oficial');
    expect(path).toHaveTextContent('Diploma aprovado');
    expect(path).toHaveTextContent('Data de publicação: sem dados.');
    expect(path.querySelector('[aria-current="step"]')).not.toBeNull();
  });

  it('links to the superseding Law and leaves later re-votes out of the dates of an earlier Decreto', () => {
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
    // The final vote of this decree is the one before it, not the later re-vote...
    const dates = screen.getByTestId('diploma-dates');
    expect(dates).toHaveTextContent('19/12/2025');
    expect(dates).not.toHaveTextContent('15/03/2026');
    // ...which is still a step of the initiative, in the path.
    expect(
      screen.getByTestId('proposal-path').querySelector('a[href="/votacoes/V-LATER"]')
    ).not.toBeNull();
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

  describe('Steps after the vote', () => {
    it('shows the steps of every decree in the chain of this diploma', () => {
      mockDecreeSummary.current = DECREE_SUMMARY;
      pathSources.decrees = [VETOED_DECREE, SECOND_VERSION_DECREE];
      const { container } = renderPage();

      const section = screen.getByTestId('proposal-path');
      expect(within(section).getAllByTestId('path-decree')).toHaveLength(2);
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
      expect(screen.queryByRole('heading', { name: 'Depois da votação' })).toBeNull();
      expectNoScoreLanguage(container.textContent);
    });

    it('says «sem dados» for a law with no steps in the file', () => {
      renderPage();
      const section = screen.getByTestId('proposal-path');
      expect(within(section).getByTestId('path-no-decree')).toHaveTextContent(
        'sem dados (o ficheiro oficial de iniciativas não regista passos depois da votação para este diploma).'
      );
      expect(section).toHaveTextContent('Dados atualizados a sem dados');
    });

    it('leaves that sentence out of acts that are never sent for promulgation', () => {
      mockDetail.data = {
        ...FULL_TIMELINE,
        diploma: { ...FULL_TIMELINE.diploma, type: 'Resolução da Assembleia da República' },
      };
      renderPage();
      expect(screen.queryByTestId('path-no-decree')).toBeNull();
    });
  });
});
