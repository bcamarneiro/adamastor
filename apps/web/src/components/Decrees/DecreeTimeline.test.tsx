import { render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { DecreeProcess } from '@/services/decrees/decrees';
import {
  AWAITING_DECREE,
  CONFIRMATION_REJECTED_DECREE,
  LAW_WITHOUT_PROMULGATION_DECREE,
  PROMULGATED_DECREE,
  SECOND_VERSION_DECREE,
  UNIDENTIFIED_DECREE,
  VETOED_DECREE,
} from '@/test/mocks/decrees';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import { DecreeTimeline } from './DecreeTimeline';

function renderTimeline(
  decree: DecreeProcess,
  props: Partial<ComponentProps<typeof DecreeTimeline>> = {}
) {
  return render(
    <MemoryRouter>
      <DecreeTimeline decree={decree} {...props} />
    </MemoryRouter>
  );
}

describe('DecreeTimeline', () => {
  it('keeps the steps closed in a list, with the state still in view', () => {
    const { container } = renderTimeline(PROMULGATED_DECREE, { collapsed: true });
    const details = container.querySelector('details');
    expect(details).not.toHaveAttribute('open');
    expect(details?.querySelector('summary')).toHaveTextContent(/^Ver os \d+ passos de /);
    expect(details).toContainElement(container.querySelector('ol'));
    expect(details).not.toContainElement(screen.getByTestId('decree-state'));
  });

  it('lists the dated steps in order, with the phase names of the file and plain days between them', () => {
    const { container } = renderTimeline(PROMULGATED_DECREE);

    expect(
      screen.getByRole('heading', {
        level: 3,
        name: 'Decreto da Assembleia da República n.º 13/XVII',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Decreto da Assembleia da República n.º 13/XVII' })
    ).toHaveAttribute('href', '/diplomas/900001');

    const steps = screen.getAllByRole('listitem').filter((li) => li.closest('ol'));
    expect(steps.map((li) => li.querySelector('.font-semibold')?.textContent)).toEqual([
      'Decreto (Publicação)',
      'Envio para promulgação',
      'Promulgação',
      'Referenda',
      'Lei (Publicação DR)',
    ]);
    expect(within(steps[1] as HTMLElement).getByText('15/10/2025')).toBeInTheDocument();
    expect(
      within(steps[1] as HTMLElement).getByText('2 dias depois do passo anterior')
    ).toBeInTheDocument();
    expect(
      within(steps[2] as HTMLElement).getByText('O Presidente da República promulgou o decreto.')
    ).toBeInTheDocument();
    expect(screen.getByTestId('decree-state')).toHaveTextContent('Publicado como lei');
    expect(screen.queryByTestId('decree-missing-steps')).toBeNull();

    expect(
      screen.getByRole('link', { name: /Ver no Diário da Assembleia da República/ })
    ).toHaveAttribute(
      'href',
      'https://debates.parlamento.pt/catalogo/r3/dar/s2a/17/01/020/2025-10-13'
    );
    expect(
      screen.getByRole('link', { name: /Iniciativa 315506 no parlamento.pt/ })
    ).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=315506'
    );
    expect(screen.getByRole('link', { name: /Ver iniciativa 315506/ })).toHaveAttribute(
      'href',
      '/initiatives/315506/details'
    );

    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
  });

  it('shows the Constitutional Court ruling only where the file names one', () => {
    const { unmount } = renderTimeline(VETOED_DECREE);
    expect(
      screen.getByText('O registo refere: Acórdão do Tribunal Constitucional n.º 1133/2025')
    ).toBeInTheDocument();
    expect(screen.getAllByText('no mesmo dia do passo anterior').length).toBeGreaterThan(0);
    expect(screen.getByText('Resultado da votação: Aprovado')).toBeInTheDocument();
    expect(screen.getByTestId('decree-state')).toHaveTextContent(
      'Vetado; seguiu-se um novo decreto'
    );
    expect(screen.getByRole('link', { name: /ver o novo decreto/ })).toHaveAttribute(
      'href',
      '/diplomas/900048'
    );
    unmount();

    const { container } = renderTimeline(CONFIRMATION_REJECTED_DECREE);
    expect(container.textContent).not.toMatch(/Tribunal Constitucional/);
    expect(container.textContent).not.toMatch(/veto político/i);
    expect(screen.getByText('Resultado da votação: Rejeitado')).toBeInTheDocument();
  });

  it('links a second version back to the vetoed decree', () => {
    renderTimeline(SECOND_VERSION_DECREE);
    expect(screen.getByRole('link', { name: /ver o decreto vetado/ })).toHaveAttribute(
      'href',
      '/diplomas/900017'
    );
  });

  it('says «sem dados» for a decree without number and for phases missing from the file', () => {
    const { unmount } = renderTimeline(UNIDENTIFIED_DECREE);
    expect(
      screen.getByRole('heading', {
        name: 'Decreto da Assembleia da República (número: sem dados)',
      })
    ).toBeInTheDocument();
    // No record to open: the name is not a link.
    expect(screen.queryByRole('link', { name: /^Decreto da Assembleia/ })).toBeNull();
    expect(screen.getByTestId('decree-state')).toHaveTextContent(
      'Enviado para promulgação; sem resposta registada'
    );
    unmount();

    renderTimeline(LAW_WITHOUT_PROMULGATION_DECREE);
    expect(screen.getByTestId('decree-missing-steps')).toHaveTextContent(
      'Sem dados no ficheiro oficial para: Promulgação, Referenda.'
    );
  });

  it('does not link to the page the reader is already on', () => {
    renderTimeline(AWAITING_DECREE, {
      currentDiplomaId: '900122',
      currentInitiativeId: '315518',
    });
    expect(screen.queryByRole('link', { name: /^Decreto da Assembleia/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Ver iniciativa 315518/ })).toBeNull();
    expect(screen.getByRole('link', { name: /Iniciativa 315518 no parlamento.pt/ })).toBeTruthy();
  });
});
