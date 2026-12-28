import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { DistrictStats } from '@/lib/supabase';
import { PortugalMap } from './PortugalMap';

const districts: DistrictStats[] = [
  {
    id: '1',
    name: 'Lisboa',
    seat_count: 48,
    active_deputies: 46,
    avg_work_score: 71.24,
    avg_attendance_rate: 88.4,
  },
  {
    id: '2',
    name: 'Açores',
    seat_count: 5,
    active_deputies: 5,
    avg_work_score: null,
    avg_attendance_rate: null,
  },
];

function renderMap(data: DistrictStats[] = districts) {
  return render(
    <MemoryRouter>
      <PortugalMap districts={data} />
    </MemoryRouter>
  );
}

function districtPath(container: HTMLElement, slug: string): Element {
  const path = container.querySelector(`a[href="/distrito/${slug}"] path`);
  if (!path) throw new Error(`sem caminho para o distrito ${slug}`);
  return path;
}

describe('PortugalMap', () => {
  it('escreve «Pontuação» com cedilha na legenda do mapa', () => {
    renderMap();

    expect(screen.getByText('Pontuação')).toBeTruthy();
    expect(screen.queryByText('Pontuacao')).toBeNull();
  });

  it('escreve «Açores» com cedilha no mapa das ilhas', () => {
    renderMap();

    expect(screen.getByText('Açores')).toBeTruthy();
    expect(screen.queryByText('Acores')).toBeNull();
  });

  it('mostra o nome e a pontuação do distrito no balão', () => {
    const { container } = renderMap();

    fireEvent.mouseEnter(districtPath(container, 'lisboa'));

    expect(screen.getByText('Lisboa')).toBeTruthy();
    expect(screen.getByText('46 deputados • 71.2 pts')).toBeTruthy();
  });

  it('diz «sem pontuação» no balão quando o distrito não tem nota', () => {
    const { container } = renderMap();

    fireEvent.mouseEnter(districtPath(container, 'acores'));

    expect(screen.getByText('5 deputados • sem pontuação')).toBeTruthy();
    expect(screen.queryByText(/N\/A/)).toBeNull();
  });

  it('não mostra balão enquanto não se passa por nenhum distrito', () => {
    renderMap();

    expect(screen.queryByText(/deputados •/)).toBeNull();
  });
});
