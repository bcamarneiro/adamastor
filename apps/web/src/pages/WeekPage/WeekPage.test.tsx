import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '@/test/memoryStorage';

vi.mock('@/lib/supabase', () => ({ supabase: {} }));

vi.mock('@/components/MainNav', () => ({
  default: () => <nav data-testid="main-nav">MainNav</nav>,
}));

vi.mock('@/components/Footer', () => ({
  default: () => <footer data-testid="footer">Footer</footer>,
}));

vi.mock('@/components/SEO', () => ({
  SEO: () => null,
}));

vi.mock('@/services/freshness/useDataFreshness', () => ({
  useDataFreshness: () => ({
    freshness: {
      lastSyncedAt: new Date('2026-12-29T07:00:00Z'),
      ageDays: 1,
      isStale: false,
    },
  }),
}));

vi.mock('@/services/districts', () => ({
  useDistrictStats: () => ({
    data: [
      { id: 'dist-1', name: 'Lisboa', active_deputies: 48 },
      { id: 'dist-2', name: 'Porto', active_deputies: 40 },
    ],
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/services/reportCard/useDistrictByPostal', () => ({
  useDistrictByPostal: () => ({ data: null, isFetching: false, error: null, refetch: vi.fn() }),
}));

const mockUseWeekDigest = vi.fn();
vi.mock('@/services/week/useWeekDigest', () => ({
  useWeekDigest: (...args: unknown[]) => mockUseWeekDigest(...args),
}));

import { WeekPage } from './WeekPage';

function makeEmptyDigest() {
  return {
    districtQuery: {
      data: {
        id: 'dist-1',
        name: 'Lisboa',
        slug: 'lisboa',
        deputies: [
          { id: 'dep-1', short_name: 'Ana Exemplo', party_acronym: 'PS', party_color: '#FF66B2' },
        ],
      },
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    },
    votesQuery: {
      data: {
        weekId: '2026-W51',
        bounds: { monday: '2026-12-14', sunday: '2026-12-20' },
        selectedVotes: [],
        totalVotesInWeek: 0,
        hasAnyVotes: false,
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    },
    initiativesQuery: {
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    },
    questionsQuery: {
      data: { items: [], unavailable: false },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    },
    agendaQuery: {
      data: { items: [], unavailable: false },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    },
    resolvedWeekId: '2026-W51',
    resolvedBounds: { monday: '2026-12-14', sunday: '2026-12-20' },
    comingWeekId: '2026-W52',
    comingBounds: { monday: '2026-12-21', sunday: '2026-12-27' },
    activity: { deputies: [], totalInitiatives: 0, totalQuestions: 0 },
  };
}

function makePopulatedDigest() {
  const base = makeEmptyDigest();
  return {
    ...base,
    votesQuery: {
      ...base.votesQuery,
      data: {
        weekId: '2026-W51',
        bounds: { monday: '2026-12-14', sunday: '2026-12-20' },
        selectedVotes: [
          {
            external_id: 'V-10',
            initiative_id: 'ini-10',
            session_number: 20,
            voted_at: '2026-12-18',
            result: 'approved' as const,
            is_unanimous: false,
            parties_favor: ['PSD', 'PS'],
            parties_against: ['CH'],
            parties_abstain: ['IL'],
            initiatives: {
              external_id: 'INI-10',
              number: '10/XVII',
              type: 'Projeto de Lei',
              title: 'Medidas para transportes públicos',
              status: 'Votação final global',
            },
          },
        ],
        totalVotesInWeek: 7,
        hasAnyVotes: true,
      },
    },
    activity: {
      deputies: [
        {
          deputy: {
            id: 'dep-1',
            short_name: 'Ana Exemplo',
            party_acronym: 'PS',
            party_color: '#FF66B2',
          },
          initiatives: [
            {
              external_id: 'INI-99',
              title: 'Apoio às creches municipais',
              number: '99',
              type: 'Projeto de Lei',
              type_desc: null,
              status: 'Entrada',
              submitted_at: '2026-12-16',
              deputy_ids: ['dep-1'],
            },
          ],
          questions: [
            {
              id: 'q-1',
              external_id: 'Q-1',
              number: '44',
              legislature_roman: 'XVII',
              session: 1,
              subject: 'Horários dos comboios suburbanos',
              sent_at: '2026-12-17',
              official_url: 'https://www.parlamento.pt/Pergunta/Q-1',
              entities: ['Ministério das Infraestruturas'],
              deputy_ids: ['dep-1'],
            },
          ],
        },
      ],
      totalInitiatives: 1,
      totalQuestions: 1,
    },
    agendaQuery: {
      ...base.agendaQuery,
      data: {
        items: [
          {
            external_id: 501,
            event_date: '2026-12-22',
            end_date: null,
            start_time: '15:00:00',
            end_time: '19:00:00',
            all_day: false,
            post_plenary: false,
            title: 'Reunião Plenária',
            subtitle: 'Debate sobre habitação',
            event_type: 'plenary' as const,
            section: 'Plenário',
            committee: null,
            location: 'Sala das Sessões',
            meeting_number: '30',
            official_url: 'https://agenda.parlamento.pt/501',
            summary_excerpt: null,
            has_more_summary: false,
            initiative_external_ids: [],
            legislature: 'XVII',
            order_value: 1,
          },
        ],
        unavailable: false,
      },
    },
  };
}

function renderWeek(initialEntry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/semana" element={<WeekPage />} />
          <Route path="/semana/:districtSlug" element={<WeekPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('WeekPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('localStorage', memoryStorage());
    mockUseWeekDigest.mockReturnValue(makeEmptyDigest());
  });

  it('shows the existing district chooser on /semana when no district is saved', () => {
    renderWeek('/semana');

    expect(screen.getByRole('heading', { level: 1, name: 'A tua semana' })).toBeInTheDocument();
    expect(screen.getByLabelText('O teu código postal')).toBeInTheDocument();
    expect(screen.getByLabelText('Ou escolhe o círculo na lista')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usar sem escolher' })).toBeNull();
  });

  it('shows the weekly digest on /semana when a district is saved, with privacy disclosure on share', () => {
    localStorage.setItem('dolho:distrito', JSON.stringify({ slug: 'lisboa', name: 'Lisboa' }));
    mockUseWeekDigest.mockReturnValue(makePopulatedDigest());

    renderWeek('/semana');

    expect(
      screen.getByRole('heading', { level: 1, name: 'A tua semana — Lisboa' })
    ).toBeInTheDocument();

    // Share disclosure on /semana explicitly warns that the shared link includes the district, never postcode.
    expect(
      screen.getByText('A ligação partilhada inclui o círculo (Lisboa), sem código postal.')
    ).toBeInTheDocument();

    // Sections appear in order: (a) votes, (b) district deputies, (c) coming week agenda.
    const headings = screen.getAllByRole('heading', { level: 2 }).map((el) => el.textContent);
    expect(headings).toEqual([
      'Votações da semana',
      'Eleitos por Lisboa nesta semana',
      'Na agenda da semana seguinte',
      'Ver também',
    ]);

    // Group vote rule is stated once on the page.
    expect(screen.getAllByText(/As votações são registadas por grupo parlamentar/i)).toHaveLength(
      1
    );

    // Vote, initiative, question, and agenda item render with links.
    expect(screen.getByRole('link', { name: 'Medidas para transportes públicos' })).toHaveAttribute(
      'href',
      '/votacoes/V-10'
    );
    expect(screen.getByRole('link', { name: 'Ver todas as votações' })).toHaveAttribute(
      'href',
      '/votacoes'
    );
    expect(screen.getByRole('link', { name: 'Ana Exemplo' })).toHaveAttribute(
      'href',
      '/deputado/dep-1'
    );
    expect(screen.getByRole('link', { name: 'Apoio às creches municipais' })).toHaveAttribute(
      'href',
      '/initiatives/INI-99/details'
    );
    expect(screen.getByRole('link', { name: 'Horários dos comboios suburbanos' })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/Pergunta/Q-1'
    );
    expect(screen.getByText(/Reunião Plenária — Debate sobre habitação/)).toBeInTheDocument();

    // Previous and next week links stay in the address with ?semana=...
    const weekNav = screen.getByTestId('week-navigation');
    expect(within(weekNav).getByRole('link', { name: /Semana anterior/ })).toHaveAttribute(
      'href',
      '/semana?semana=2026-W50'
    );
    expect(within(weekNav).getByRole('link', { name: /Semana seguinte/ })).toHaveAttribute(
      'href',
      '/semana?semana=2026-W52'
    );
  });

  it('shows plain empty states with the data date when a week has no records (never zero)', () => {
    mockUseWeekDigest.mockReturnValue(makeEmptyDigest());

    renderWeek('/semana/lisboa?semana=2026-W51');

    expect(screen.getByTestId('week-votes-empty')).toHaveTextContent(
      /Sem votações registadas na semana de 14 a 20 de dezembro de 2026\. Dados verificados a 29 de dezembro de 2026\./
    );
    expect(screen.getByTestId('week-activity-empty')).toHaveTextContent(
      /Sem iniciativas assinadas nem perguntas enviadas ao Governo registadas na semana de 14 a 20 de dezembro de 2026 pelos deputados eleitos por Lisboa\. Dados verificados a 29 de dezembro de 2026\./
    );
    expect(screen.getByTestId('week-agenda-empty')).toHaveTextContent(
      /Sem eventos marcados na agenda para a semana de 21 a 27 de dezembro de 2026\. Dados verificados a 29 de dezembro de 2026\./
    );
  });

  it('copies the public /semana/:slug?semana= URL when sharing from /semana', async () => {
    localStorage.setItem('dolho:distrito', JSON.stringify({ slug: 'lisboa', name: 'Lisboa' }));
    mockUseWeekDigest.mockReturnValue(makePopulatedDigest());
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
    });

    renderWeek('/semana');
    fireEvent.click(screen.getByRole('button', { name: 'Partilhar' }));

    await screen.findByText('Ligação copiada.');
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('/semana/lisboa?semana=2026-W51')
    );
  });

  it('shows a notice when ?semana= is invalid and falls back to the latest week', () => {
    mockUseWeekDigest.mockReturnValue(makePopulatedDigest());

    renderWeek('/semana/lisboa?semana=2025-W53');
    expect(screen.getByTestId('invalid-week-notice')).toBeInTheDocument();
    expect(mockUseWeekDigest).toHaveBeenCalledWith('lisboa', null);
  });

  it('shows a clear not-found page for an unknown district slug', () => {
    mockUseWeekDigest.mockReturnValue({
      ...makeEmptyDigest(),
      districtQuery: {
        data: null,
        isFetching: false,
        isError: false,
        refetch: vi.fn(),
      },
    });

    renderWeek('/semana/atlantida');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Círculo não encontrado' })
    ).toBeInTheDocument();
  });
});
