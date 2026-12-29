import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DistrictPage } from './DistrictPage';

vi.mock('@/components/MainNav', () => ({ default: () => null }));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/components/SEO', () => ({ SEO: () => null }));
vi.mock('@/components/ReportCard/DistrictDeputyList', () => ({ DistrictDeputyList: () => null }));
vi.mock('@/services/reportCard/useDeputiesByDistrict', () => ({
  useDeputiesByDistrict: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/lib/supabase', () => ({ supabase: {}, type: {} }));
vi.mock('@tanstack/react-query', () => ({
  useQuery: () => query.current,
}));

const refetch = vi.fn();
const query = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/distrito/inexistente']}>
      <Routes>
        <Route path="/distrito/:districtSlug" element={<DistrictPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('DistrictPage — círculo não encontrado', () => {
  beforeEach(() => {
    query.current = { data: null, isFetching: false, isError: false, refetch };
  });

  it('mostra o título com acento quando o círculo não existe', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Círculo não encontrado' })).toBeTruthy();
  });

  it('não mostra a forma sem acento', () => {
    renderPage();

    expect(screen.queryByText(/nao encontrado/)).toBeNull();
  });

  it('leva à lista dos círculos, por link', () => {
    renderPage();

    const all = screen.getByRole('link', { name: 'Ver todos os círculos' });
    expect(all.getAttribute('href')).toBe('/distritos');
  });

  it('não diz que o círculo não existe quando foi a ligação que falhou', () => {
    query.current = { data: undefined, isFetching: false, isError: true, refetch };
    renderPage();

    expect(screen.queryByText(/não encontrado/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
