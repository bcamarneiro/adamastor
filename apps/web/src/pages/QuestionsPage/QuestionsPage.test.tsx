import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { summarizeGovernmentQuestions } from 'shared';
import { describe, expect, it, vi } from 'vitest';
import {
  buildQuestionItem,
  type GovernmentQuestionAddresseeRow,
  toQuestionAddresseeInput,
} from '@/services/questions/questions';
import type { GovernmentQuestionsDataset } from '@/services/questions/useGovernmentQuestions';
import { QuestionsPage } from './QuestionsPage';

const mockState = vi.hoisted(() => ({
  data: undefined as GovernmentQuestionsDataset | undefined,
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
}));

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/services/questions/useGovernmentQuestions', () => ({
  useGovernmentQuestions: () => mockState,
}));

const AS_OF = '2026-12-29';

function buildDataset(rows: GovernmentQuestionAddresseeRow[]): GovernmentQuestionsDataset {
  const items = rows
    .map((r) => buildQuestionItem(r, AS_OF))
    .filter((x): x is NonNullable<typeof x> => x !== null);
  return {
    items,
    summary: summarizeGovernmentQuestions(rows.map(toQuestionAddresseeInput), AS_OF),
    dataDate: rows.length > 0 ? '2026-12-29' : null,
    asOfIso: AS_OF,
    partyColors: { PS: '#f06292', IL: '#00aeef' },
    isUnavailable: rows.length === 0,
  };
}

const sampleRows: GovernmentQuestionAddresseeRow[] = [
  {
    id: 'addr-1',
    question_id: 'q-1',
    addressee_index: 0,
    entity_name: 'Ministra do Ambiente e Energia',
    sent_at: '2026-10-01',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    is_resent: false,
    resent_at: null,
    is_returned: false,
    is_withdrawn: false,
    answered_at: '2026-10-25',
    answer_entity: 'Ministra do Ambiente e Energia',
    answer_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?fich=resp1.pdf',
    answer_count: 1,
    question: {
      id: 'q-1',
      external_id: '187797',
      number: '50',
      legislature: 17,
      legislature_roman: 'XVII',
      session: 1,
      question_type: 'Pergunta',
      req_type: 'AC',
      subject: 'Gestão de resíduos na área metropolitana',
      submitted_at: '2026-09-30',
      sent_at: '2026-10-01',
      document_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?fich=q1.pdf',
      official_url:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797',
      authors: [
        {
          id: 'aut-1',
          question_id: 'q-1',
          deputy_id: 'dep-1',
          cadastro_id: 5001,
          author_name: 'Ana Costa',
          party_acronym: 'PS',
          author_order: 0,
        },
      ],
    },
  },
  {
    id: 'addr-2',
    question_id: 'q-2',
    addressee_index: 0,
    entity_name: 'Ministra da Saúde',
    sent_at: '2026-08-01',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    is_resent: false,
    resent_at: null,
    is_returned: false,
    is_withdrawn: false,
    answered_at: null,
    answer_entity: null,
    answer_url: null,
    answer_count: 0,
    question: {
      id: 'q-2',
      external_id: '200002',
      number: '80',
      legislature: 17,
      legislature_roman: 'XVII',
      session: 1,
      question_type: 'Pergunta',
      req_type: 'AC',
      subject: 'Urgências de obstetrícia em Setúbal',
      submitted_at: '2026-07-31',
      sent_at: '2026-08-01',
      document_url: null,
      official_url:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=200002',
      authors: [
        {
          id: 'aut-2',
          question_id: 'q-2',
          deputy_id: 'dep-2',
          cadastro_id: 5002,
          author_name: 'João Silva',
          party_acronym: 'IL',
          author_order: 0,
        },
      ],
    },
  },
  {
    id: 'addr-3',
    question_id: 'q-3',
    addressee_index: 0,
    entity_name: 'Ministra da Saúde',
    sent_at: '2026-09-01',
    is_extended: false,
    extended_at: null,
    extension_days: null,
    is_resent: false,
    resent_at: null,
    is_returned: false,
    is_withdrawn: true,
    answered_at: null,
    answer_entity: null,
    answer_url: null,
    answer_count: 0,
    question: {
      id: 'q-3',
      external_id: '200003',
      number: '99',
      legislature: 17,
      legislature_roman: 'XVII',
      session: 1,
      question_type: 'Pergunta',
      req_type: 'AC',
      subject: 'Pergunta retirada que não deve aparecer',
      submitted_at: '2026-09-01',
      sent_at: '2026-09-01',
      document_url: null,
      official_url:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=200003',
      authors: [],
    },
  },
];

function renderPage(initialEntry = '/perguntas') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QuestionsPage />
    </MemoryRouter>
  );
}

describe('QuestionsPage', () => {
  it('mostra «sem dados» e nunca zero quando as tabelas estão vazias ou indisponíveis', () => {
    mockState.data = buildDataset([]);
    mockState.isLoading = false;
    mockState.error = null;

    renderPage();

    expect(screen.getByRole('heading', { name: 'Perguntas ao Governo' })).toBeTruthy();
    expect(screen.getAllByText('sem dados').length).toBeGreaterThanOrEqual(5);
    expect(screen.getByText(/Como estes números são contados/)).toBeTruthy();
  });

  it('mostra o resumo por entidade por ordem alfabética, permite reordenar e filtrar por estado e grupo', () => {
    mockState.data = buildDataset(sampleRows);
    mockState.isLoading = false;
    mockState.error = null;

    renderPage();

    // Excluded withdrawn question is not listed, and exclusion count is explained in counting rules
    expect(screen.queryByText('Pergunta retirada que não deve aparecer')).toBeNull();
    expect(screen.getByText(/1 retiradas e 0 devolvidas/)).toBeTruthy();

    // Ministry table starts sorted alphabetically (Ministra da Saúde before Ministra do Ambiente)
    const table = screen.getByRole('table');
    const bodyRows = within(table).getAllByRole('row').slice(1);
    expect(bodyRows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
      'Ministra da Saúde',
      'Ministra do Ambiente e Energia',
    ]);
    // Missing median for Ministra da Saúde renders "sem dados", never 0
    expect(bodyRows[0]?.textContent).toContain('sem dados');

    // Re-sort by Respondidas descending puts Ministra do Ambiente first
    fireEvent.click(within(table).getByRole('button', { name: 'Respondidas' }));
    const resortedRows = within(table).getAllByRole('row').slice(1);
    expect(resortedRows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
      'Ministra do Ambiente e Energia',
      'Ministra da Saúde',
    ]);

    // Filter by state "Prazo ultrapassado"
    const overdueBtn = screen.getByRole('button', { name: 'Prazo ultrapassado', pressed: false });
    fireEvent.click(overdueBtn);
    expect(overdueBtn.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Urgências de obstetrícia em Setúbal')).toBeTruthy();
    expect(screen.queryByText('Gestão de resíduos na área metropolitana')).toBeNull();

    // Clear filters restores both
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(screen.getByText('Gestão de resíduos na área metropolitana')).toBeTruthy();
    expect(screen.getByText('Urgências de obstetrícia em Setúbal')).toBeTruthy();

    // Official links present
    const officialLinks = screen.getAllByRole('link', { name: /Ver no parlamento\.pt/ });
    expect(officialLinks[0]?.getAttribute('href')).toContain(
      'DetalhePerguntaRequerimento.aspx?BID='
    );
  });
});
