import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeLabels } from './ThemeLabels';

const mockUseInitiativeThemes = vi.fn();

vi.mock('@/services/themes/useThemes', () => ({
  useItemThemes: (...args: unknown[]) => mockUseInitiativeThemes(...args),
}));

function renderLabels() {
  return render(
    <MemoryRouter>
      <ThemeLabels initiativeExternalId="315001" />
    </MemoryRouter>
  );
}

describe('ThemeLabels', () => {
  beforeEach(() => {
    mockUseInitiativeThemes.mockReset();
  });

  it('links each theme of the initiative to its theme page', () => {
    mockUseInitiativeThemes.mockReturnValue({
      data: [
        { theme: 'habitacao', official_signal: '8460', keyword: 'rendas' },
        { theme: 'impostos', official_signal: null, keyword: 'IVA' },
      ],
    });
    renderLabels();

    expect(mockUseInitiativeThemes).toHaveBeenCalledWith('initiative', '315001');
    const list = screen.getByRole('list', { name: 'Temas' });
    expect(list).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Habitação' })).toHaveAttribute(
      'href',
      '/temas/habitacao'
    );
    expect(screen.getByRole('link', { name: 'Impostos' })).toHaveAttribute(
      'href',
      '/temas/impostos'
    );
    expect(screen.getByRole('link', { name: 'Como classificamos' })).toHaveAttribute(
      'href',
      '/metodologia#temas'
    );
  });

  it('links an item without a theme to the catch-all', () => {
    mockUseInitiativeThemes.mockReturnValue({
      data: [{ theme: 'outros', official_signal: null, keyword: null }],
    });
    renderLabels();

    expect(screen.getByRole('link', { name: 'Outros / sem tema atribuído' })).toHaveAttribute(
      'href',
      '/temas/outros'
    );
  });

  it('shows nothing while the item has no classification', () => {
    mockUseInitiativeThemes.mockReturnValue({ data: null });
    const { container } = renderLabels();

    expect(container).toBeEmptyDOMElement();
  });
});
