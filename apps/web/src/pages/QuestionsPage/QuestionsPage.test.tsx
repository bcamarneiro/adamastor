import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { summarizeGovernmentQuestions } from 'shared';
import { describe, expect, it, vi } from 'vitest';
import {
  buildQuestionListItem,
  type GovernmentQuestionListRow,
  type QuestionListFilters,
} from '@/services/questions/questions';
import type {
  GovernmentQuestionsPage,
  GovernmentQuestionsSummaryData,
} from '@/services/questions/useGovernmentQuestions';
import { QuestionsPage } from './QuestionsPage';

const AS_OF = '2026-12-29';

const mockSummaryState = vi.hoisted(() => ({
  data: undefined as GovernmentQuestionsSummaryData | undefined,
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
}));

const mockListCalls = vi.hoisted(() => ({
  lastFilters: null as QuestionListFilters | null,
  rows: [] as GovernmentQuestionListRow[],
  isUnavailable: false,
  hasNextPage: false,
  fetchNextPage: vi.fn(),
}));

const mockAuthorLinks = vi.hoisted(() => ({
  current: new Map<string, Record<string, string>>(),
}));

// The themes of each row are read apart from the list; these tests are about the list.
vi.mock('@/services/themes/useThemes', () => ({
  useRowThemes: () => new Map<string, string[]>(),
  useThemeFilterReady: () => false,
}));
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/services/questions/useGovernmentQuestions', () => ({
  useGovernmentQuestionsSummary: () => mockSummaryState,
  useQuestionAuthorLinks: () => mockAuthorLinks.current,
  useGovernmentQuestionsList: (filters: QuestionListFilters) => {
    mockListCalls.lastFilters = filters;
    const items = mockListCalls.rows
      .map((r) => buildQuestionListItem(r, AS_OF))
      .filter((item) => {
        if (filters.status && item.classification.status !== filters.status) return false;
        if (filters.entity && item.entityName !== filters.entity) return false;
        if (filters.group && !item.authorGroups.includes(filters.group)) return false;
        return true;
      });
    const page: GovernmentQuestionsPage = {
      items,
      totalCount: items.length,
      isUnavailable: mockListCalls.isUnavailable,
    };
    return {
      data: { pages: [page] },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      hasNextPage: mockListCalls.hasNextPage,
      fetchNextPage: mockListCalls.fetchNextPage,
      isFetchingNextPage: false,
    };
  },
}));

const sampleListRows: GovernmentQuestionListRow[] = [
  {
    id: 'addr-1',
    question_id: 'q-1',
    external_id: '187797',
    number: '50',
    legislature: 17,
    legislature_roman: 'XVII',
    session: 1,
    subject: 'Gestão de resíduos na área metropolitana',
    submitted_at: '2026-09-30',
    document_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?fich=q1.pdf',
    official_url:
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797',
    addressee_index: 0,
    entity_name: 'Ministra do Ambiente e Energia',
    sent_at: '2026-10-01',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    answered_at: '2026-10-25',
    answer_entity: 'Ministra do Ambiente e Energia',
    answer_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?fich=resp1.pdf',
    deadline_date: '2026-10-31',
    first_author_name: 'Ana Costa',
    first_author_group: 'PS',
    author_count: 1,
    author_groups: ['PS'],
  },
  {
    id: 'addr-2',
    question_id: 'q-2',
    external_id: '200002',
    number: '80',
    legislature: 17,
    legislature_roman: 'XVII',
    session: 1,
    subject: 'Urgências de obstetrícia em Setúbal',
    submitted_at: '2026-07-31',
    document_url: null,
    official_url:
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=200002',
    addressee_index: 0,
    entity_name: 'Ministra da Saúde',
    sent_at: '2026-08-01',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    answered_at: null,
    answer_entity: null,
    answer_url: null,
    deadline_date: '2026-08-31',
    first_author_name: 'João Silva',
    first_author_group: 'IL',
    author_count: 9,
    author_groups: ['IL'],
  },
];

function buildPopulatedSummary(): GovernmentQuestionsSummaryData {
  return {
    summary: summarizeGovernmentQuestions(
      [
        {
          questionId: 'q-1',
          entityName: 'Ministra do Ambiente e Energia',
          sentAt: '2026-10-01',
          isExtended: false,
          extendedAt: null,
          extensionDays: null,
          answeredAt: '2026-10-25',
          isWithdrawn: false,
          isReturned: false,
          authorGroups: ['PS'],
        },
        {
          questionId: 'q-2',
          entityName: 'Ministra da Saúde',
          sentAt: '2026-08-01',
          isExtended: false,
          extendedAt: null,
          extensionDays: null,
          answeredAt: null,
          isWithdrawn: false,
          isReturned: false,
          authorGroups: ['IL'],
        },
        {
          questionId: 'q-3',
          entityName: 'Ministra da Saúde',
          sentAt: '2026-09-01',
          isExtended: false,
          extendedAt: null,
          extensionDays: null,
          answeredAt: null,
          isWithdrawn: true,
          isReturned: false,
          authorGroups: [],
        },
      ],
      AS_OF
    ),
    dataDate: '2026-12-29',
    asOfIso: AS_OF,
    partyColors: { PS: '#f06292', IL: '#00aeef' },
    isUnavailable: false,
  };
}

function renderPage(initialEntry = '/perguntas') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QuestionsPage />
    </MemoryRouter>
  );
}

describe('QuestionsPage', () => {
  it('mostra «sem dados» e nunca zero quando as tabelas estão vazias ou indisponíveis', () => {
    mockSummaryState.data = {
      summary: summarizeGovernmentQuestions([], AS_OF),
      dataDate: null,
      asOfIso: AS_OF,
      partyColors: {},
      isUnavailable: true,
    };
    mockSummaryState.isLoading = false;
    mockSummaryState.error = null;
    mockListCalls.rows = [];
    mockListCalls.isUnavailable = true;
    mockListCalls.hasNextPage = false;

    renderPage();

    expect(screen.getByRole('heading', { name: 'Perguntas ao Governo' })).toBeTruthy();
    expect(screen.getAllByText('sem dados').length).toBeGreaterThanOrEqual(5);
    expect(screen.getByRole('heading', { name: 'Como contamos' })).toBeTruthy();
  });

  it('mostra o resumo por entidade por ordem alfabética, reordena, usa lista paginada com autores resumidos e filtros no query', () => {
    mockSummaryState.data = buildPopulatedSummary();
    mockSummaryState.isLoading = false;
    mockSummaryState.error = null;
    mockListCalls.rows = sampleListRows;
    mockListCalls.isUnavailable = false;
    mockListCalls.hasNextPage = true;
    mockListCalls.fetchNextPage.mockClear();

    renderPage();

    expect(screen.getByText(/1 retiradas e 0 devolvidas/)).toBeTruthy();

    // Compact author summary ("e mais N") instead of full co-author dump
    // The party is now a link, so the sentence is read from the whole paragraph.
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === 'P' && element.textContent === 'Autores: João Silva e mais 8 (IL)'
      )
    ).toBeTruthy();

    // Ministry table starts sorted alphabetically (Ministra da Saúde before Ministra do Ambiente)
    const table = screen.getByRole('table');
    const bodyRows = within(table).getAllByRole('row').slice(1);
    expect(bodyRows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
      'Ministra da Saúde',
      'Ministra do Ambiente e Energia',
    ]);
    expect(bodyRows[0]?.textContent).toContain('sem dados');

    // Re-sort by Respondidas descending puts Ministra do Ambiente first
    fireEvent.click(within(table).getByRole('button', { name: 'Respondidas' }));
    const resortedRows = within(table).getAllByRole('row').slice(1);
    expect(resortedRows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
      'Ministra do Ambiente e Energia',
      'Ministra da Saúde',
    ]);

    // Filter by state "Prazo ultrapassado" passes status to the server-filtered list hook
    const overdueBtn = screen.getByRole('button', { name: 'Prazo ultrapassado', pressed: false });
    fireEvent.click(overdueBtn);
    expect(overdueBtn.getAttribute('aria-pressed')).toBe('true');
    expect(mockListCalls.lastFilters?.status).toBe('overdue');
    expect(screen.getByText('Urgências de obstetrícia em Setúbal')).toBeTruthy();
    expect(screen.queryByText('Gestão de resíduos na área metropolitana')).toBeNull();

    // Clear filters restores both
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(mockListCalls.lastFilters?.status).toBeNull();
    expect(screen.getByText('Gestão de resíduos na área metropolitana')).toBeTruthy();
    expect(screen.getByText('Urgências de obstetrícia em Setúbal')).toBeTruthy();

    // Pagination triggers fetchNextPage
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais perguntas' }));
    expect(mockListCalls.fetchNextPage).toHaveBeenCalledTimes(1);

    // Official links present
    const officialLinks = screen.getAllByRole('link', { name: /Ver no parlamento\.pt/ });
    expect(officialLinks[0]?.getAttribute('href')).toContain(
      'DetalhePerguntaRequerimento.aspx?BID='
    );
  });
});
