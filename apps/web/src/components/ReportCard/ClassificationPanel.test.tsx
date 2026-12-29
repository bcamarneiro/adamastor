import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ClassificationPanel } from './ClassificationPanel';

interface Props {
  grade: string;
  score: number;
  proposalCount: number;
  interventionCount: number;
  questionCount: number;
  attendanceRate: number | null;
  nationalRank: number | null;
  districtRank: number | null;
}

const props: Props = {
  grade: 'B',
  score: 92,
  proposalCount: 12,
  interventionCount: 30,
  questionCount: 5,
  attendanceRate: 87.4,
  nationalRank: 42,
  districtRank: 7,
};

function open(overrides: Partial<Props> = {}) {
  render(<ClassificationPanel {...props} {...overrides} />);
  fireEvent.click(screen.getByRole('button', { name: /Ver como é calculada/ }));
}

describe('ClassificationPanel — painel do cálculo em português', () => {
  it('escreve «Entradas» e «Resultado», não «Inputs» nem «Output»', () => {
    open();

    expect(screen.getByRole('heading', { name: 'Entradas' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Resultado' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Inputs' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Output' })).toBeNull();
  });

  it('mostra as contagens e a nota atribuída', () => {
    open();

    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('30')).toBeTruthy();
    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.getByText(/92 pts/)).toBeTruthy();
    expect(screen.getByText(/92 pts/).closest('p')?.textContent).toContain('Nota B');
  });

  it('mostra a presença em percentagem inteira e diz que não conta para a pontuação', () => {
    open();

    expect(screen.getByText('87%')).toBeTruthy();
    expect(screen.getByText('(não incluída na pontuação)')).toBeTruthy();
  });

  it('esconde a presença quando o deputado não tem esse dado', () => {
    open({ attendanceRate: null });

    expect(screen.queryByText(/Presença em plenário/)).toBeNull();
  });
});
