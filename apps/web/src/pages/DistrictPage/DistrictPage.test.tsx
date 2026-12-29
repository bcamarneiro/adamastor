import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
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
  useQuery: () => ({ data: null, isLoading: false }),
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/distrito/inexistente']}>
      <Routes>
        <Route path="/distrito/:districtSlug" element={<DistrictPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('DistrictPage — distrito não encontrado', () => {
  it('mostra o título com acento quando o distrito não existe', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Distrito não encontrado' })).toBeTruthy();
  });

  it('não mostra a forma sem acento', () => {
    renderPage();

    expect(screen.queryByText(/nao encontrado/)).toBeNull();
  });

  it('leva mesmo ao início, por link, quando o distrito não existe', () => {
    renderPage();

    const inicio = screen.getByRole('link', { name: 'Voltar ao início' });
    expect(inicio.getAttribute('href')).toBe('/');
    expect(screen.queryByRole('button', { name: /Voltar ao inicio/ })).toBeNull();
  });
});
