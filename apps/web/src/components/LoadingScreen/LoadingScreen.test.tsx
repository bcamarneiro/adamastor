import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoadingScreen from './LoadingScreen';

// Mock the useGlobalLoading hook
let mockIsLoading = true;
vi.mock('../../hooks/useGlobalLoading', () => ({
  useGlobalLoading: () => ({ isLoading: mockIsLoading }),
}));

describe('LoadingScreen', () => {
  beforeEach(() => {
    mockIsLoading = true;
  });

  it('should render when loading is true', () => {
    mockIsLoading = true;
    render(<LoadingScreen />);

    const loadingContainer = screen.getByRole('status');
    expect(loadingContainer).toBeTruthy();
  });

  it('should not render when loading is false', () => {
    mockIsLoading = false;
    render(<LoadingScreen />);

    const loadingContainer = screen.queryByRole('status');
    expect(loadingContainer).toBeNull();
  });

  it('should have accessible role="status"', () => {
    render(<LoadingScreen />);

    const loadingContainer = screen.getByRole('status');
    expect(loadingContainer).toBeTruthy();
  });

  it('should have aria-label for screen readers', () => {
    render(<LoadingScreen />);

    const loadingContainer = screen.getByLabelText('A carregar conteúdo');
    expect(loadingContainer).toBeTruthy();
  });

  it('should have aria-live="polite" for assistive technologies', () => {
    render(<LoadingScreen />);

    const loadingContainer = screen.getByRole('status');
    expect(loadingContainer.getAttribute('aria-live')).toBe('polite');
  });

  it('should display Portuguese loading text', () => {
    render(<LoadingScreen />);

    const loadingText = screen.getByText('A carregar...');
    expect(loadingText).toBeTruthy();
  });

  it('avisa a um canto, sem tapar a página', () => {
    render(<LoadingScreen />);

    const loadingContainer = screen.getByRole('status');
    expect(loadingContainer.className).toContain('fixed');
    expect(loadingContainer.className).not.toContain('inset-0');
  });
});
