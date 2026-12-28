import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import InitiativesPage from './InitiativesPage';

vi.mock('@/components/SEO', () => ({ SEO: () => null, SEO_CONFIGS: { initiatives: {} } }));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/initiatives']}>
      <InitiativesPage />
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
