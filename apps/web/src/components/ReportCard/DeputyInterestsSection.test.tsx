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
    cadastro_id: 90001,
    legislature: 17,
    profession: 'Economista',
    source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=90001',
    synced_at: '2026-12-20T07:00:00Z',
  },
  positions: [
    {
      id: 'pos-1',
      deputy_id: 'dep-1',
      legislature: 17,
      external_id: 70001,
      description: 'Membro da Assembleia Municipal\nDireção associativa (2019)',
      is_former: false,
      sort_order: 1,
      synced_at: '2026-12-20T07:00:00Z',
    },
    {
      id: 'pos-2',
      deputy_id: 'dep-1',
      legislature: 17,
      external_id: 70002,
      description: 'Consultor no setor privado (2015-2019)',
      is_former: true,
      sort_order: 1,
      synced_at: '2026-12-20T07:00:00Z',
    },
  ],
  organs: [
    {
      id: 'org-1',
      deputy_id: 'dep-1',
      legislature: 17,
      organ_type: 'commission',
      organ_external_id: 8101,
      organ_acronym: 'CEC',
      organ_name: 'Comissão de Educação e Ciência',
      membership_type: 'Efetivo',
      roles: ['CGP'],
      synced_at: '2026-12-20T07:00:00Z',
    },
    {
      id: 'org-2',
      deputy_id: 'dep-1',
      legislature: 17,
      organ_type: 'commission',
      organ_external_id: 8102,
      organ_acronym: 'CCCJD',
      organ_name: 'Comissão de Cultura, Comunicação, Juventude e Desporto',
      membership_type: 'Suplente',
      roles: [],
      synced_at: '2026-12-20T07:00:00Z',
    },
  ],
  profileError: false,
  positionsError: false,
  organsError: false,
  hasAnyProfiles: true,
  profileSyncedAt: '2026-12-20T07:00:00Z',
  fileSyncedAt: '2026-12-29T07:00:00Z',
};

describe('DeputyInterestsSection — states & accuracy', () => {
  it('State 1 (loading): renders skeleton only, with no text claim', () => {
    render(
      <MemoryRouter>
        <DeputyInterestsSection isLoading biographyId={90001} />
      </MemoryRouter>
    );

    const skeleton = screen.getByTestId('deputy-interests-loading');
    expect(skeleton).toHaveAttribute('aria-busy', 'true');
    expect(skeleton.textContent).toBe('');
    expect(screen.queryByTestId('deputy-interests-absent')).toBeNull();
    expect(screen.queryByTestId('deputy-interests-empty')).toBeNull();
    expect(screen.queryByTestId('deputy-interests-error')).toBeNull();
    expect(screen.queryByText(/Nada declarado/)).toBeNull();
    expect(screen.queryByText(/Sem dados/)).toBeNull();
  });

  it('State 2 (error): shows "Não foi possível carregar" with retry (never "sem registo"), including per-group errors', () => {
    const onRetry = vi.fn();

    const { rerender } = render(
      <MemoryRouter>
        <DeputyInterestsSection
          interests={{
            profile: null,
            positions: [],
            organs: [],
            profileError: true,
            positionsError: false,
            organsError: false,
            hasAnyProfiles: false,
            profileSyncedAt: null,
            fileSyncedAt: '2026-12-29T07:00:00Z',
          }}
          onRetry={onRetry}
          biographyId={90001}
        />
      </MemoryRouter>
    );

    const errorBox = screen.getByTestId('deputy-interests-error');
    expect(errorBox).toHaveTextContent('Não foi possível carregar');
    expect(errorBox.textContent).not.toMatch(/sem registo|sem dados/i);
    fireEvent.click(within(errorBox).getByRole('button', { name: 'Tentar novamente' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <MemoryRouter>
        <DeputyInterestsSection
          interests={{
            ...SAMPLE_INTERESTS,
            positions: [],
            positionsError: true,
          }}
          onRetry={onRetry}
          biographyId={90001}
        />
      </MemoryRouter>
    );

    const posError = screen.getByTestId('interests-group-positions-error');
    expect(posError).toHaveTextContent('Cargos e funções declarados');
    expect(posError).toHaveTextContent('Não foi possível carregar');
    fireEvent.click(within(posError).getByRole('button', { name: 'Tentar novamente' }));
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('interests-group-commissions')).toBeTruthy();
  });

  it('State 3a (empty or unmigrated tables, before first sync): shows plain "Sem dados" with no date and no false absence claim', () => {
    render(
      <MemoryRouter>
        <DeputyInterestsSection
          interests={{
            profile: null,
            positions: [],
            organs: [],
            profileError: false,
            positionsError: false,
            organsError: false,
            hasAnyProfiles: false,
            profileSyncedAt: null,
            fileSyncedAt: '2026-12-29T07:00:00Z',
          }}
          biographyId={90001}
        />
      </MemoryRouter>
    );

    const empty = screen.getByTestId('deputy-interests-empty');
    expect(empty).toHaveTextContent('Sem dados');
    expect(empty.textContent).not.toContain('não consta');
    expect(empty.textContent).not.toContain('29/12/2026');
    expect(screen.queryByTestId('deputy-interests-absent')).toBeNull();
    expect(screen.queryByTestId('deputy-interests-date')).toBeNull();
  });

  it('State 3b (deputy absent from a populated source file): shows absence sentence with published date', () => {
    render(
      <MemoryRouter>
        <DeputyInterestsSection
          interests={{
            profile: null,
            positions: [],
            organs: [],
            profileError: false,
            positionsError: false,
            organsError: false,
            hasAnyProfiles: true,
            profileSyncedAt: null,
            fileSyncedAt: '2026-12-29T07:00:00Z',
          }}
          biographyId={90001}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId('deputy-interests-absent')).toHaveTextContent(
      'Sem dados: este deputado não consta do ficheiro publicado pelo Parlamento em 29/12/2026.'
    );
    expect(screen.queryByTestId('deputy-interests-date')).toBeNull();
  });

  it('State 4 (deputy present): distinguishes populated groups (without counts) from empty groups ("Nada declarado neste campo"), uses profile.synced_at, and shows disclaimer once', () => {
    const { container } = render(
      <MemoryRouter>
        <DeputyInterestsSection interests={SAMPLE_INTERESTS} biographyId={90001} />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: 'Registo biográfico: profissão, cargos e órgãos' })
    ).toBeTruthy();
    const interestsLink = screen.getByRole('link', { name: /Registo de Interesses do Parlamento/ });
    expect(interestsLink).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/RegistoInteresses/Paginas/deputados-e-membrosgoverno.aspx'
    );

    expect(screen.getByTestId('deputy-declared-profession')).toHaveTextContent('Economista');
    expect(screen.getByTestId('deputy-interests-date')).toHaveTextContent(
      'Data dos dados: 20/12/2026'
    );

    const disclaimerMatches = container.textContent?.match(
      /Mostrado tal como declarado no registo oficial da Assembleia da República; pode estar desatualizado\./g
    );
    expect(disclaimerMatches).toHaveLength(1);

    // Populated groups start collapsed with NO numeric counts
    const currentBtn = within(screen.getByTestId('interests-group-current-positions')).getByRole(
      'button'
    );
    expect(currentBtn).toHaveAttribute('aria-expanded', 'false');
    expect(currentBtn.textContent?.trim()).toBe('Cargos e funções atuais');

    const commBtn = within(screen.getByTestId('interests-group-commissions')).getByRole('button');
    expect(commBtn.textContent?.trim()).toBe('Comissões parlamentares');

    // Empty groups for a present deputy show "Nada declarado neste campo"
    expect(screen.getByTestId('interests-group-working-groups')).toHaveTextContent(
      'Nada declarado neste campo'
    );
    expect(screen.getByTestId('interests-group-subcommissions')).toHaveTextContent(
      'Nada declarado neste campo'
    );

    fireEvent.click(currentBtn);
    expect(currentBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Membro da Assembleia Municipal/)).toBeTruthy();

    fireEvent.click(commBtn);
    const commItems = within(screen.getByTestId('interests-group-commissions')).getAllByRole(
      'listitem'
    );
    expect(commItems[0]).toHaveTextContent(
      'Comissão de Cultura, Comunicação, Juventude e Desporto'
    );
    expect(commItems[1]).toHaveTextContent('Comissão de Educação e Ciência');
    expect(commItems[1]).toHaveTextContent('Efetivo · CGP');

    expect(container.textContent).not.toMatch(/conflit/i);
    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
  });

  it('always shows declared profession (CadProfissao) in the block even when page header shows a profession from another source, while hiding duplicate scraped Biografia', () => {
    const deputy = createMockDeputyDetail({
      biography_id: 90001,
      profession: 'Professora (biografia raspada)',
      bio_narrative: 'Texto antigo raspado',
    });

    render(
      <MemoryRouter>
        <ReportCardDetail deputy={deputy} interests={SAMPLE_INTERESTS} />
      </MemoryRouter>
    );

    expect(screen.getByTestId('deputy-background')).toHaveTextContent(
      'Professora (biografia raspada)'
    );
    expect(screen.getByTestId('deputy-declared-profession')).toHaveTextContent('Economista');
    expect(screen.queryByRole('heading', { name: 'Biografia' })).toBeNull();
  });
});
