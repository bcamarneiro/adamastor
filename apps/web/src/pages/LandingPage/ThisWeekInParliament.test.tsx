import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgendaEvent } from '@/services/agenda';
import { ThisWeekInParliament } from './ThisWeekInParliament';

const mockPlenary = vi.hoisted(() => ({
  items: [] as AgendaEvent[],
  isLoading: false,
}));

vi.mock('@/lib/supabase', () => ({ supabase: {} }));

vi.mock('@/services/agenda', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/agenda')>();
  return {
    ...actual,
    useUpcomingPlenaryItems: () => ({
      data: mockPlenary.items,
      isLoading: mockPlenary.isLoading,
    }),
  };
});

describe('ThisWeekInParliament', () => {
  beforeEach(() => {
    mockPlenary.items = [];
    mockPlenary.isLoading = false;
  });

  it('renders nothing when there are no upcoming plenary items', () => {
    const { container } = render(
      <MemoryRouter>
        <ThisWeekInParliament />
      </MemoryRouter>
    );
    expect(container.firstChild).toBeNull();
  });

  it('shows up to three upcoming plenary sessions and links to /agenda', () => {
    mockPlenary.items = [
      {
        external_id: 49025,
        event_date: '2027-01-06',
        end_date: '2027-01-06',
        start_time: '15:00:00',
        end_time: '23:59:00',
        all_day: false,
        post_plenary: false,
        title: 'Plenário',
        subtitle: 'Reunião n.º 32',
        event_type: 'plenary',
        section: 'Plenário',
        committee: null,
        location: 'Plenário',
        meeting_number: '32',
        official_url: null,
        summary: 'ORDEM DO DIA 15:00 Fixação da Ordem do Dia.',
        initiative_external_ids: [],
        legislature: 'XVII',
        order_value: 0,
      },
      {
        external_id: 49024,
        event_date: '2027-01-07',
        end_date: '2027-01-07',
        start_time: '15:00:00',
        end_time: '23:59:00',
        all_day: false,
        post_plenary: false,
        title: 'Plenário',
        subtitle: 'Reunião n.º 33',
        event_type: 'plenary',
        section: 'Plenário',
        committee: null,
        location: 'Plenário',
        meeting_number: '33',
        official_url: null,
        summary: 'Declarações Políticas',
        initiative_external_ids: [],
        legislature: 'XVII',
        order_value: 0,
      },
    ];

    render(
      <MemoryRouter>
        <ThisWeekInParliament />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Esta semana no Parlamento' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver toda a agenda' })).toHaveAttribute(
      'href',
      '/agenda'
    );
    expect(screen.getByText('Plenário — Reunião n.º 32')).toBeInTheDocument();
    expect(screen.getByText('Plenário — Reunião n.º 33')).toBeInTheDocument();
    expect(screen.getAllByText('15:00 (hora de Lisboa)')).toHaveLength(2);
  });
});
