import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { summarizeGovernmentQuestions } from 'shared';
import { describe, expect, it, vi } from 'vitest';
import {
  buildQuestionItem,
  type DeputyQuestionsResult,
  type GovernmentQuestionAddresseeRow,
  toQuestionAddresseeInput,
} from '@/services/questions';
import { DeputyQuestionsList } from './DeputyQuestionsList';

const mockState = vi.hoisted(() => ({
  data: undefined as DeputyQuestionsResult | undefined,
  isLoading: false,
  error: null as Error | null,
}));

vi.mock('@/services/questions/useGovernmentQuestions', () => ({
  useDeputyQuestions: () => mockState,
}));

const AS_OF = '2026-12-29';

function renderBlock() {
  return render(
    <MemoryRouter>
      <DeputyQuestionsList deputyId="dep-1" deputyName="Ana Costa" />
    </MemoryRouter>
  );
}

describe('DeputyQuestionsList', () => {
  it('mostra «sem dados» quando as tabelas ainda não existem', () => {
    mockState.data = {
      items: [],
      summary: summarizeGovernmentQuestions([], AS_OF),
      isUnavailable: true,
    };
    mockState.isLoading = false;
    mockState.error = null;

    renderBlock();

    expect(screen.getByRole('heading', { name: 'Perguntas ao Governo' })).toBeTruthy();
    expect(screen.getByText('sem dados')).toBeTruthy();
  });

  it('lista as perguntas do deputado com estado e ligação oficial', () => {
    const rows: GovernmentQuestionAddresseeRow[] = [
      {
        id: 'addr-1',
        question_id: 'q-1',
        addressee_index: 0,
        entity_name: 'Ministra da Saúde',
        sent_at: '2026-10-01',
        is_extended: false,
        extended_at: null,
        extension_days: null,
        is_resent: false,
        resent_at: null,
        is_returned: false,
        is_withdrawn: false,
        answered_at: '2026-10-20',
        answer_entity: 'Ministra da Saúde',
        answer_url: null,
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
          subject: 'Acesso a consultas de especialidade',
          submitted_at: '2026-09-30',
          sent_at: '2026-10-01',
          document_url: null,
          official_url:
            'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797',
        },
      },
    ];

    const items = rows
      .map((r) => buildQuestionItem(r, AS_OF))
      .filter((x): x is NonNullable<typeof x> => x !== null);

    mockState.data = {
      items,
      summary: summarizeGovernmentQuestions(rows.map(toQuestionAddresseeInput), AS_OF),
      isUnavailable: false,
    };
    mockState.isLoading = false;
    mockState.error = null;

    renderBlock();

    expect(screen.getByText('Acesso a consultas de especialidade')).toBeTruthy();
    expect(screen.getByText('Respondida')).toBeTruthy();
    expect(screen.getByText(/Ministra da Saúde/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Ver no parlamento\.pt/ }).getAttribute('href')).toBe(
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=187797'
    );
    expect(
      screen.getByRole('link', { name: 'Ver todas as perguntas ao Governo' }).getAttribute('href')
    ).toBe('/perguntas?q=Ana%20Costa');
  });
});
