import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataFreshnessBanner } from '@/components/DataFreshnessBanner';

vi.unmock('@/components/DataFreshnessBanner');

const freshness = vi.fn();

vi.mock('@/services/freshness/useDataFreshness', () => ({
  useDataFreshness: () => ({ freshness: freshness() }),
}));

describe('DataFreshnessBanner', () => {
  it('não aparece quando os dados estão frescos', () => {
    freshness.mockReturnValue({
      lastSyncedAt: new Date('2026-12-20T03:12:00Z'),
      ageDays: 1,
      isStale: false,
    });

    render(<DataFreshnessBanner />);

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('não aparece quando não há data de sincronização', () => {
    freshness.mockReturnValue(null);

    render(<DataFreshnessBanner />);

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('avisa quando os dados estão velhos, com a data e a idade', () => {
    freshness.mockReturnValue({
      lastSyncedAt: new Date('2026-12-15T03:12:00Z'),
      ageDays: 6,
      isStale: true,
    });

    render(<DataFreshnessBanner />);

    const banner = screen.getByRole('status');
    expect(banner.textContent).toContain('Dados desatualizados.');
    expect(banner.textContent).toContain('15 de dezembro de 2026');
    expect(banner.textContent).toContain('(6 dias)');
  });

  it('escreve «dia» no singular quando só passou um dia', () => {
    freshness.mockReturnValue({
      lastSyncedAt: new Date('2026-12-20T03:12:00Z'),
      ageDays: 1,
      isStale: true,
    });

    render(<DataFreshnessBanner />);

    const banner = screen.getByRole('status');
    expect(banner.textContent).toContain('(1 dia)');
    expect(banner.textContent).not.toContain('(1 dias)');
  });
});
