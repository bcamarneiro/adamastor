import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeputyListItem } from '@/lib/deputyIndicators';
import { useActiveDeputies } from '@/services/deputyList';
import { createMockDeputyListItem } from '@/test/mocks/deputyList';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import { DeputyListPage } from './DeputyListPage';

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null, SEO_CONFIGS: { deputyList: {} } }));
vi.mock('@/components/LegislatureBadge', () => ({ LegislatureBadge: () => null }));
vi.mock('@/services/deputyList', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/deputyList')>()),
  useActiveDeputies: vi.fn(),
}));

const deputies: DeputyListItem[] = [
  createMockDeputyListItem({
    id: 'c',
    short_name: 'Zulmira Amostra',
    attendance_rate: 0,
    meetings_total: 0,
    proposal_count: 30,
  }),
  createMockDeputyListItem({
    id: 'a',
    short_name: 'Ana Exemplo',
    attendance_rate: 80,
    proposal_count: 5,
  }),
  createMockDeputyListItem({
    id: 'b',
    short_name: 'Álvaro Modelo',
    party_id: 'party-b',
    party_acronym: 'PB',
    district_id: 'district-porto',
    district_name: 'Porto',
    attendance_rate: 95.4,
    proposal_count: 12,
  }),
];

function mockDeputies(data: DeputyListItem[]) {
  vi.mocked(useActiveDeputies).mockReturnValue({
    data,
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof useActiveDeputies>);
}

function renderPage(url = '/lista') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <DeputyListPage />
    </MemoryRouter>
  );
}

function rowNames() {
  return screen.getAllByTestId('deputy-list-name').map((name) => name.textContent);
}

describe('DeputyListPage', () => {
  beforeEach(() => mockDeputies(deputies));

  it('mostra todos os deputados por ordem alfabética, por omissão', () => {
    renderPage();

    expect(rowNames()).toEqual(['Álvaro Modelo', 'Ana Exemplo', 'Zulmira Amostra']);
    expect(screen.getByTestId('deputy-list-count').textContent).toBe('3 deputados');
    expect((screen.getByLabelText('Ordenar por') as HTMLSelectElement).value).toBe('name');
  });

  it('mostra presenças e iniciativas em colunas separadas e «sem dados» sem registos', () => {
    renderPage();

    const rows = screen.getAllByTestId('deputy-list-row');
    expect(rows[0].querySelector('[data-testid="indicator-attendance"]')?.textContent).toBe('95 %');
    expect(rows[0].querySelector('[data-testid="indicator-initiatives"]')?.textContent).toBe('12');
    expect(rows[2].querySelector('[data-testid="indicator-attendance"]')?.textContent).toBe(
      'sem dados'
    );
  });

  it('não mostra nota, pontos nem posição', () => {
    const { container } = renderPage();

    expectNoScoreLanguage(container.textContent);
    // The letters of the directory are headings and index entries, never part of a deputy's row.
    for (const row of screen.getAllByTestId('deputy-list-row')) expectNoGradeLetter(row);
    expect(screen.queryByLabelText(/Nota/)).toBeNull();
  });

  it('filtra por partido', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Partido'), { target: { value: 'pb' } });

    expect(rowNames()).toEqual(['Álvaro Modelo']);
    expect(screen.getByTestId('deputy-list-count').textContent).toBe('1 deputado');
  });

  it('abre já filtrada quando o endereço traz os filtros', () => {
    renderPage('/lista?q=alvaro&partido=pb&ordem=attendance');

    expect(rowNames()).toEqual(['Álvaro Modelo']);
    expect((screen.getByLabelText('Nome') as HTMLInputElement).value).toBe('alvaro');
    expect((screen.getByLabelText('Partido') as HTMLSelectElement).value).toBe('pb');
    expect((screen.getByLabelText('Ordenar por') as HTMLSelectElement).value).toBe('attendance');
  });

  it('filtra por distrito', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Círculo eleitoral'), { target: { value: 'lisboa' } });

    expect(rowNames()).toEqual(['Ana Exemplo', 'Zulmira Amostra']);
  });

  it('ordena por iniciativas quando o leitor escolhe', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'initiatives' } });

    expect(rowNames()).toEqual(['Zulmira Amostra', 'Álvaro Modelo', 'Ana Exemplo']);
  });

  it('ordena por presenças e deixa para o fim quem não tem registos', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'attendance' } });

    expect(rowNames()).toEqual(['Álvaro Modelo', 'Ana Exemplo', 'Zulmira Amostra']);
  });

  it('diz quando nenhum deputado corresponde aos filtros', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Partido'), { target: { value: 'pb' } });
    fireEvent.change(screen.getByLabelText('Círculo eleitoral'), { target: { value: 'lisboa' } });

    expect(screen.getByText('Nenhum deputado corresponde a estes filtros.')).toBeTruthy();
    expect(screen.queryAllByTestId('deputy-list-row')).toHaveLength(0);
  });

  it('arruma os nomes por letra, com um índice que só tem as letras que existem', () => {
    renderPage();

    const index = screen.getByRole('navigation', { name: 'Índice por letra' });
    expect(
      within(index)
        .getAllByRole('link')
        .map((link) => link.textContent)
    ).toEqual(['A', 'Z']);
    expect(within(index).getByRole('link', { name: 'A' }).getAttribute('href')).toBe('#letra-A');

    const letterA = screen.getByRole('region', { name: 'Letra A' });
    expect(within(letterA).getAllByTestId('deputy-list-row')).toHaveLength(2);
    expect(within(letterA).getByRole('heading').textContent).toBe('AÁlvaro Modelo – Ana Exemplo');
  });

  it('mostra todos de uma vez e tira o índice quando a ordem não é alfabética', () => {
    mockDeputies(
      Array.from({ length: 45 }, (_, index) =>
        createMockDeputyListItem({
          id: `d-${index}`,
          short_name: `Deputado ${String(index + 1).padStart(2, '0')}`,
          proposal_count: index,
        })
      )
    );
    renderPage();
    expect(screen.getAllByTestId('deputy-list-row')).toHaveLength(45);

    fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'initiatives' } });
    expect(screen.queryByRole('navigation', { name: 'Índice por letra' })).toBeNull();
    expect(screen.getAllByTestId('deputy-list-row')).toHaveLength(45);
    expect(rowNames()[0]).toBe('Deputado 45');
  });

  it('leva à metodologia', () => {
    renderPage();

    expect(
      screen.getByRole('link', { name: 'Ver o que cada indicador mede' }).getAttribute('href')
    ).toBe('/metodologia');
  });
});
