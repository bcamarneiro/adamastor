import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { DistrictStats } from '@/lib/supabase';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { getDeputyCountColor, PortugalMap } from './PortugalMap';

const districts: DistrictStats[] = [
  {
    id: '1',
    name: 'Lisboa',
    seat_count: 48,
    active_deputies: 46,
    avg_attendance_rate: 88.4,
    total_proposals: 120,
  },
  {
    id: '2',
    name: 'Açores',
    seat_count: 5,
    active_deputies: 5,
    avg_attendance_rate: null,
    total_proposals: 0,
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
  it('diz na legenda que a cor é o número de deputados', () => {
    renderMap();

    const legend = screen.getByTestId('map-legend');
    expect(legend.textContent).toContain('N.º de deputados');
    expect(legend.textContent).toContain('20 ou mais');
    expect(legend.textContent).toContain('1 a 3');
    expect(legend.textContent).toContain('sem dados');
    expect(legend.textContent).not.toMatch(/Pontuação|A \(85\+\)/);
  });

  it('pinta cada distrito pelo número de deputados', () => {
    const { container } = renderMap();

    expect(districtPath(container, 'lisboa').getAttribute('fill')).toBe('var(--map-deputies-4)');
    expect(districtPath(container, 'acores').getAttribute('fill')).toBe('var(--map-deputies-2)');
    expect(districtPath(container, 'porto').getAttribute('fill')).toBe('var(--map-deputies-null)');
  });

  it('escolhe o escalão certo nos limites', () => {
    expect(getDeputyCountColor(3)).toBe('var(--map-deputies-1)');
    expect(getDeputyCountColor(4)).toBe('var(--map-deputies-2)');
    expect(getDeputyCountColor(19)).toBe('var(--map-deputies-3)');
    expect(getDeputyCountColor(20)).toBe('var(--map-deputies-4)');
    expect(getDeputyCountColor(0)).toBe('var(--map-deputies-null)');
    expect(getDeputyCountColor(null)).toBe('var(--map-deputies-null)');
  });

  it('escreve «Açores» com cedilha no mapa das ilhas', () => {
    renderMap();

    expect(screen.getByText('Açores')).toBeTruthy();
    expect(screen.queryByText('Acores')).toBeNull();
  });

  it('mostra o nome e o número de deputados do distrito no balão, sem pontos', () => {
    const { container } = renderMap();

    fireEvent.mouseEnter(districtPath(container, 'lisboa'));

    expect(screen.getByText('Lisboa')).toBeTruthy();
    expect(screen.getByText('46 deputados')).toBeTruthy();
    expectNoScoreLanguage(screen.getByText('46 deputados').parentElement?.textContent);
  });

  it('não mostra balão enquanto não se passa por nenhum distrito', () => {
    renderMap();

    expect(screen.queryByText(/\d+ deputados$/)).toBeNull();
  });
});
