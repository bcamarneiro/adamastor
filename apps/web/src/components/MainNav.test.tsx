import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import MainNav from './MainNav';

const renderAt = (pathname: string) =>
  render(
    <MemoryRouter initialEntries={[pathname]}>
      <MainNav />
    </MemoryRouter>
  );

/** The menu across the top: the first of the two navigations called «Principal». */
const desktopMenu = () => screen.getAllByRole('navigation', { name: 'Principal' })[0];

const texts = (links: HTMLElement[]) => links.map((link) => link.textContent);

describe('MainNav', () => {
  it('has five entries, in the order of the site map', () => {
    renderAt('/');

    expect(
      within(desktopMenu())
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')])
    ).toEqual([
      ['O teu círculo', '/report-card'],
      ['Propostas', '/initiatives'],
      ['Deputados', '/lista'],
      ['Temas', '/temas'],
      ['Agenda', '/agenda'],
    ]);
  });

  it.each([
    ['/initiatives', 'Propostas'],
    ['/initiatives/315002/details', 'Propostas'],
    ['/votacoes', 'Propostas'],
    ['/votacoes/123', 'Propostas'],
    ['/como-votavas', 'Propostas'],
    ['/diplomas/45', 'Propostas'],
    ['/peticoes/7', 'Propostas'],
    ['/partidos/pa', 'Deputados'],
    ['/perguntas', 'Deputados'],
    ['/deputado/abc', 'Deputados'],
    ['/distrito/porto', 'O teu círculo'],
    ['/semana', 'O teu círculo'],
    ['/semana/porto', 'O teu círculo'],
    ['/temas/habitacao', 'Temas'],
    ['/agenda', 'Agenda'],
  ])('on %s marks «%s» and no other entry', (pathname, name) => {
    renderAt(pathname);

    const links = within(desktopMenu()).getAllByRole('link');
    expect(texts(links.filter((link) => link.hasAttribute('aria-current')))).toEqual([name]);
  });

  it('marks no entry on a page outside the sections', () => {
    renderAt('/about');

    const links = within(desktopMenu()).getAllByRole('link');
    expect(links.filter((link) => link.hasAttribute('aria-current'))).toEqual([]);
  });

  it('on a small screen lists the pages under each section, and the pages about the site', () => {
    renderAt('/diplomas');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));

    const menu = screen.getAllByRole('navigation', { name: 'Principal' })[1];
    expect(texts(within(menu).getAllByRole('link'))).toEqual([
      'O teu círculo',
      'A tua semana',
      'Todos os círculos',
      'Propostas',
      'Iniciativas',
      'Votações',
      'Leis e diplomas',
      'Petições',
      'E tu, como votavas?',
      'Deputados',
      'Lista',
      'Partidos',
      'Perguntas ao Governo',
      'Parlamento',
      'Temas',
      'Agenda',
      'Sobre',
      'Metodologia',
      'Estado dos dados',
    ]);
    expect(
      within(menu).getByRole('link', { name: 'Leis e diplomas' }).getAttribute('aria-current')
    ).toBe('page');
    expect(within(menu).getByRole('link', { name: 'Propostas' }).getAttribute('aria-current')).toBe(
      'true'
    );
  });
});
