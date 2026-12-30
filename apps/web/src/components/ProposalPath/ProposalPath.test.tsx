import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PathInitiative } from '@/services/proposalPath/proposalPath';
import { DECREE_SUMMARY, SECOND_VERSION_DECREE, VETOED_DECREE } from '@/test/mocks/decrees';
import { pathDiploma, pathSources, resetPathSources } from '@/test/mocks/proposalPath';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import { ProposalPath, type ProposalPathProps } from './ProposalPath';

const partiesEnabled = vi.hoisted(() => ({ calls: [] as boolean[] }));

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/services/proposalPath/useProposalPath', async () => {
  const { fakeUseProposalPath } = await import('@/test/mocks/proposalPath');
  return { useProposalPath: fakeUseProposalPath };
});
vi.mock('@/services/decrees/useDecrees', () => ({
  useDecreeSummary: () => ({ data: DECREE_SUMMARY, isLoading: false }),
}));
vi.mock('@/services/votes/useRecentVotes', () => ({
  useVoteParties: (enabled: boolean) => {
    partiesEnabled.calls.push(enabled);
    return { data: enabled ? ['PS', 'PSD'] : undefined };
  },
}));

function initiative(externalId: string, overrides: Partial<PathInitiative> = {}): PathInitiative {
  return {
    external_id: externalId,
    title: `Iniciativa de exemplo ${externalId}`,
    number: externalId.slice(-2),
    type: 'J',
    type_desc: 'Projeto de Lei',
    status: 'Votação na generalidade',
    submitted_at: '2026-02-01',
    source_url: null,
    votes: [],
    ...overrides,
  };
}

function renderPath(props: Partial<ProposalPathProps> = {}) {
  return render(
    <MemoryRouter>
      <ProposalPath initiativeIds={['9001']} emptyText="Sem iniciativa associada." {...props} />
    </MemoryRouter>
  );
}

describe('ProposalPath', () => {
  beforeEach(() => {
    resetPathSources();
    partiesEnabled.calls = [];
  });

  it('lists the steps of one initiative in order, each linked to its page', () => {
    pathSources.initiatives = [
      initiative('9001', {
        votes: [
          {
            external_id: 'V-1',
            session_number: 12,
            voted_at: '2026-03-10',
            result: 'approved',
            is_unanimous: false,
            parties_favor: ['PS', 'PSD'],
            parties_against: ['XX'],
            parties_abstain: [],
          },
        ],
      }),
    ];
    pathSources.petitions = [
      {
        external_id: '9101',
        number: '5',
        session: '1',
        legislature_roman: 'XVII',
        subject: 'Petição de exemplo',
        entered_at: '2026-01-10',
        originated_initiative_external_ids: ['9001'],
      },
    ];
    pathSources.diplomas = [
      pathDiploma({
        external_id: '9301',
        dar_published_at: '2026-04-08',
        published_at: '2026-04-28',
        initiative_external_ids: ['9001'],
      }),
    ];
    const { container } = renderPath({ currentPath: '/votacoes/V-1' });

    expect(
      screen.getByRole('heading', { level: 2, name: 'O percurso desta proposta' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Iniciativa de exemplo 9001' })
    ).toBeInTheDocument();

    const steps = Array.from(screen.getByTestId('path-steps').children);
    expect(steps.map((el) => el.querySelector('p.font-semibold')?.textContent)).toEqual([
      expect.stringContaining('Petição que deu origem à iniciativa'),
      expect.stringContaining('Entrada na Assembleia da República'),
      expect.stringContaining('Votação: Aprovado'),
      expect.stringContaining('Publicação no Diário da Assembleia da República'),
      expect.stringContaining('Publicação em Diário da República'),
    ]);
    expect(steps[0]?.querySelector('a')).toHaveAttribute('href', '/peticoes/9101');
    expect(steps[1]?.querySelector('a')).toHaveAttribute('href', '/initiatives/9001/details');
    expect(steps[3]?.querySelector('a')).toHaveAttribute('href', '/diplomas/9301');

    // The step of the page being read is marked and is not a link.
    const current = container.querySelectorAll('[aria-current="step"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toBe(steps[2]);
    expect(current[0]).toHaveTextContent('Esta página');
    expect(current[0]?.querySelector('a[href="/votacoes/V-1"]')).toBeNull();

    expect(container).toHaveTextContent('por grupo parlamentar');
    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
  });

  it('links each party of a vote to its page, and leaves an unknown name as text', () => {
    pathSources.initiatives = [
      initiative('9001', {
        votes: [
          {
            external_id: 'V-1',
            session_number: 12,
            voted_at: '2026-03-10',
            result: 'rejected',
            is_unanimous: false,
            parties_favor: ['PS'],
            parties_against: ['PSD', 'XX'],
            parties_abstain: [],
          },
        ],
      }),
    ];
    renderPath();

    const path = screen.getByTestId('proposal-path');
    expect(within(path).getByRole('link', { name: 'PS' })).toHaveAttribute('href', '/partidos/ps');
    expect(within(path).getByRole('link', { name: 'PSD' })).toHaveAttribute(
      'href',
      '/partidos/psd'
    );
    expect(within(path).queryByRole('link', { name: 'XX' })).toBeNull();
    expect(path).toHaveTextContent('XX');
    expect(partiesEnabled.calls).toContain(true);
  });

  it('says in one sentence when nothing beyond the entry is known', () => {
    pathSources.initiatives = [initiative('9001')];
    renderPath();

    expect(screen.getByTestId('path-only-entry')).toHaveTextContent(
      'Sem mais passos registados depois da entrada.'
    );
    expect(screen.getByTestId('path-steps').children).toHaveLength(1);
    // No vote to show: the list of parties is not asked for.
    expect(partiesEnabled.calls).not.toContain(true);
  });

  it('groups by initiative, the first three open and the rest on request', () => {
    const ids = ['9001', '9002', '9003', '9004', '9005'];
    pathSources.initiatives = ids.map((id) => initiative(id));
    const { container } = renderPath({ initiativeIds: ids });

    const groups = screen.getAllByTestId('path-group');
    expect(groups.map((el) => el.querySelector('h3')?.textContent)).toEqual(
      ids.map((id) => `Iniciativa de exemplo ${id}`)
    );
    const more = screen.getByTestId('path-more-groups');
    expect(more.tagName).toBe('DETAILS');
    expect(more).not.toHaveAttribute('open');
    expect(more.querySelector('summary')).toHaveTextContent('Ver o percurso de mais 2 iniciativas');
    expect(within(more).getAllByTestId('path-group')).toHaveLength(2);
    expect(container).toHaveTextContent('As iniciativas estão pela ordem do registo oficial.');
  });

  it('names a failed request and still shows the steps it has', () => {
    pathSources.initiatives = [initiative('9001')];
    pathSources.failed = ['agenda', 'passos do decreto'];
    renderPath();

    const note = screen.getByTestId('path-incomplete');
    expect(note).toHaveAttribute('role', 'status');
    expect(note).toHaveTextContent(
      'Não foi possível carregar: agenda, passos do decreto. O percurso pode estar incompleto.'
    );
    expect(screen.getByTestId('path-steps')).toBeInTheDocument();
  });

  it('states source and data date of the decree steps, and keeps each decree apart', () => {
    pathSources.initiatives = [initiative('315160')];
    pathSources.decrees = [
      { ...VETOED_DECREE, initiative_external_ids: ['315160'] },
      SECOND_VERSION_DECREE,
    ];
    renderPath({ initiativeIds: ['315160'] });

    const path = screen.getByTestId('proposal-path');
    expect(path).toHaveTextContent('Dados atualizados a 30 de dezembro de 2026');
    expect(path).toHaveTextContent('O ficheiro não indica o tipo de veto');
    expect(
      within(path).getByRole('link', { name: 'Iniciativas no parlamento.pt' })
    ).toHaveAttribute('href', 'https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx');
    const decrees = within(path).getAllByTestId('path-decree');
    expect(decrees).toHaveLength(2);
    expect(within(decrees[0] as HTMLElement).getByTestId('decree-state')).toHaveTextContent(
      'Vetado'
    );
    expect(within(decrees[1] as HTMLElement).getByTestId('decree-state')).toHaveTextContent(
      'Publicado como lei'
    );
  });

  it('says what the page asks when the record links it to no initiative', () => {
    renderPath({ initiativeIds: [] });

    expect(screen.getByText('Sem iniciativa associada.')).toBeInTheDocument();
    expect(screen.queryByTestId('path-group')).toBeNull();
    expect(screen.queryByText(/tipo de veto/)).toBeNull();
  });
});
