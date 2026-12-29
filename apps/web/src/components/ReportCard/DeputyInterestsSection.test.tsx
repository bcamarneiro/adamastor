import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { DeputyInterestsData } from '../../lib/supabase';
import { createMockDeputyDetail } from '../../test/mocks/deputies';
import { expectNoGradeLetter, expectNoScoreLanguage } from '../../test/scoreLanguage';
import { DeputyInterestsSection } from './DeputyInterestsSection';
import { ReportCardDetail } from './ReportCardDetail';

vi.mock('../../services/attendance/useAttendanceBreakdown', () => ({
  useAttendanceBreakdown: () => ({ data: [] }),
}));

const SAMPLE_INTERESTS: DeputyInterestsData = {
  profile: {
    id: 'prof-1',
    deputy_id: 'dep-1',
    cadastro_id: 8246,
    legislature: 17,
    profession: 'Gestora de Comunicação',
    source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=8246',
    synced_at: '2026-12-29T07:00:00Z',
  },
  positions: [
    {
      id: 'pos-1',
      deputy_id: 'dep-1',
      legislature: 17,
      external_id: 44667,
      description: 'Deputada Municipal\nMembro de direção associativa',
      is_former: false,
      sort_order: 1,
      synced_at: '2026-12-29T07:00:00Z',
    },
    {
      id: 'pos-2',
      deputy_id: 'dep-1',
      legislature: 17,
      external_id: 44668,
      description: 'Responsável de comunicação no setor privado',
      is_former: true,
      sort_order: 1,
      synced_at: '2026-12-29T07:00:00Z',
    },
  ],
  organs: [
    {
      id: 'org-1',
      deputy_id: 'dep-1',
      legislature: 17,
      organ_type: 'commission',
      organ_external_id: 8454,
      organ_acronym: 'CEC',
      organ_name: 'Comissão de Educação e Ciência',
      membership_type: 'Efetivo',
      roles: ['CGP'],
      synced_at: '2026-12-29T07:00:00Z',
    },
    {
      id: 'org-2',
      deputy_id: 'dep-1',
      legislature: 17,
      organ_type: 'commission',
      organ_external_id: 8458,
      organ_acronym: 'CCCJD',
      organ_name: 'Comissão de Cultura, Comunicação, Juventude e Desporto',
      membership_type: 'Suplente',
      roles: [],
      synced_at: '2026-12-29T07:00:00Z',
    },
    {
      id: 'org-3',
      deputy_id: 'dep-1',
      legislature: 17,
      organ_type: 'working_group',
      organ_external_id: 8471,
      organ_acronym: 'GT-RECD',
      organ_name: 'Grupo de Trabalho - Revisão do Estatuto da Carreira Docente',
      membership_type: 'Efetivo',
      roles: ['Coordenador'],
      synced_at: '2026-12-29T07:00:00Z',
    },
    {
      id: 'org-4',
      deputy_id: 'dep-1',
      legislature: 17,
      organ_type: 'subcommission',
      organ_external_id: 8475,
      organ_acronym: 'SIND',
      organ_name: 'Subcomissão para a Igualdade e Não Discriminação',
      membership_type: 'Efetivo',
      roles: [],
      synced_at: '2026-12-29T07:00:00Z',
    },
  ],
  syncedAt: '2026-12-29T07:00:00Z',
};

describe('DeputyInterestsSection', () => {
  it('shows "sem dados" (never zero) with source, date, and disclaimer when deputy has no record', () => {
    const { container } = render(
      <MemoryRouter>
        <DeputyInterestsSection interests={null} biographyId={1234} />
      </MemoryRouter>
    );

    const section = screen.getByTestId('deputy-interests-section');
    expect(screen.getByRole('heading', { name: 'Registo de interesses e cargos' })).toBeTruthy();
    expect(
      within(screen.getByTestId('deputy-interests-empty')).getByText('sem dados')
    ).toBeTruthy();
    expect(screen.getByTestId('deputy-interests-date')).toHaveTextContent(
      'Data dos dados: sem dados'
    );
    expect(section.textContent).toContain(
      'Mostrado tal como declarado no registo oficial da Assembleia da República; pode estar desatualizado.'
    );
    expect(section.textContent).not.toMatch(/conflit/i);

    const officialLink = within(section).getByRole('link', { name: /Fonte: parlamento\.pt/ });
    expect(officialLink).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=1234'
    );

    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
  });

  it('renders collapsed groups with counts and expands items as published on toggle', () => {
    const { container } = render(
      <MemoryRouter>
        <DeputyInterestsSection interests={SAMPLE_INTERESTS} biographyId={8246} />
      </MemoryRouter>
    );

    expect(screen.getByTestId('deputy-declared-profession')).toHaveTextContent(
      'Gestora de Comunicação'
    );
    expect(screen.getByTestId('deputy-interests-date')).toHaveTextContent(
      'Data dos dados: 29/12/2026'
    );

    // Groups start collapsed with counts
    const currentBtn = within(screen.getByTestId('interests-group-current-positions')).getByRole(
      'button'
    );
    const formerBtn = within(screen.getByTestId('interests-group-former-positions')).getByRole(
      'button'
    );
    const commBtn = within(screen.getByTestId('interests-group-commissions')).getByRole('button');
    const gtBtn = within(screen.getByTestId('interests-group-working-groups')).getByRole('button');
    const scomBtn = within(screen.getByTestId('interests-group-subcommissions')).getByRole(
      'button'
    );

    expect(currentBtn).toHaveAttribute('aria-expanded', 'false');
    expect(currentBtn).toHaveTextContent('Cargos e funções atuais');
    expect(currentBtn).toHaveTextContent('1');
    expect(formerBtn).toHaveTextContent('1');
    expect(commBtn).toHaveTextContent('2');
    expect(gtBtn).toHaveTextContent('1');
    expect(scomBtn).toHaveTextContent('1');

    // Items are hidden while collapsed
    expect(screen.queryByText(/Membro de direção associativa/)).toBeNull();
    expect(screen.queryByText('Comissão de Educação e Ciência')).toBeNull();

    // Expand current positions
    fireEvent.click(currentBtn);
    expect(currentBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Deputada Municipal/)).toBeTruthy();
    expect(screen.getByText('Cargo ou função atual')).toBeTruthy();

    // Expand commissions and verify alphabetical order, membership type, and role
    fireEvent.click(commBtn);
    expect(commBtn).toHaveAttribute('aria-expanded', 'true');
    const commItems = within(screen.getByTestId('interests-group-commissions')).getAllByRole(
      'listitem'
    );
    expect(commItems[0]).toHaveTextContent(
      'Comissão de Cultura, Comunicação, Juventude e Desporto'
    );
    expect(commItems[0]).toHaveTextContent('Suplente');
    expect(commItems[1]).toHaveTextContent('Comissão de Educação e Ciência');
    expect(commItems[1]).toHaveTextContent('Efetivo · CGP');

    // Collapse back
    fireEvent.click(currentBtn);
    expect(currentBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/Deputada Municipal/)).toBeNull();

    // Neutrality & hard limits checks
    expect(container.textContent).not.toMatch(/conflit/i);
    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
  });

  it('does not duplicate the scraped Biografia section when structured positions exist', () => {
    const deputy = createMockDeputyDetail({
      biography_id: 8246,
      bio_narrative: 'Deputada Municipal\nResponsável de comunicação',
    });

    render(
      <MemoryRouter>
        <ReportCardDetail deputy={deputy} interests={SAMPLE_INTERESTS} />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Registo de interesses e cargos' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Biografia' })).toBeNull();
  });
});
