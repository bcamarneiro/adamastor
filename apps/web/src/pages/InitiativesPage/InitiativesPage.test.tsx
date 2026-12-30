import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import InitiativeList from './InitiativeList/InitiativeList';
import InitiativesPage from './InitiativesPage';

// The themes of each row are read apart from the list; these tests are about the list.
vi.mock('@/services/themes/useThemes', () => ({
  useRowThemes: () => new Map<string, string[]>(),
  useThemeFilterReady: () => false,
}));
vi.mock('@/components/Footer', () => ({ default: () => null }));
vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/components/SEO', () => ({ SEO: () => null, SEO_CONFIGS: { initiatives: {} } }));
vi.mock('@/services/legislature', () => ({
  useCurrentLegislature: () => ({ data: { number: 17, roman: 'XVII' }, isPending: false }),
}));
vi.mock('@/services/initiatives', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/initiatives')>();
  return {
    ...actual,
    useInitiatives: () => ({
      data: { pages: [{ items: [], totalCount: 0 }] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    }),
  };
});

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/initiatives']}>
      <Routes>
        <Route path="/initiatives" element={<InitiativesPage />}>
          <Route index element={<InitiativeList />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe('InitiativesPage — ligação do cabeçalho', () => {
  it('mostra o nome da secção em português', () => {
    renderPage();

    expect(screen.getByRole('link', { name: 'Iniciativas' })).toBeTruthy();
  });

  it('não mostra o nome em inglês', () => {
    renderPage();

    expect(screen.queryByText('Initiatives')).toBeNull();
  });
});
