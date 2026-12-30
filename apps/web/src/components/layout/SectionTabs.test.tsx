import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SectionTabs } from './SectionTabs';

const renderAt = (pathname: string) =>
  render(
    <MemoryRouter initialEntries={[pathname]}>
      <SectionTabs />
    </MemoryRouter>
  );

const current = (name: string) => screen.getByRole('link', { name }).getAttribute('aria-current');

describe('SectionTabs', () => {
  it('lists the pages of the section as links, in a named navigation', () => {
    renderAt('/votacoes');

    const nav = screen.getByRole('navigation', { name: 'Páginas de «Propostas»' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')])
    ).toEqual([
      ['Iniciativas', '/initiatives'],
      ['Votações', '/votacoes'],
      ['Leis e diplomas', '/diplomas'],
      ['Petições', '/peticoes'],
    ]);
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('marks the page the reader is on, and only that one', () => {
    renderAt('/votacoes');

    expect(current('Votações')).toBe('page');
    expect(current('Iniciativas')).toBeNull();
    expect(current('Leis e diplomas')).toBeNull();
    expect(current('Petições')).toBeNull();
  });

  it.each([
    ['/votacoes/123', 'Votações'],
    ['/initiatives/315002/details', 'Iniciativas'],
    ['/diplomas/45', 'Leis e diplomas'],
    ['/peticoes/7', 'Petições'],
    ['/deputado/abc', 'Lista'],
    ['/partidos/pa', 'Partidos'],
    ['/distrito/porto', 'Todos os círculos'],
    ['/semana/porto', 'A tua semana'],
  ])('on %s keeps «%s» marked as the list the page belongs to', (pathname, name) => {
    renderAt(pathname);

    expect(current(name)).toBe('true');
    expect(
      screen.getAllByRole('link').filter((link) => link.hasAttribute('aria-current'))
    ).toHaveLength(1);
  });

  it.each([
    '/',
    '/temas',
    '/temas/habitacao',
    '/agenda',
    '/about',
    '/como-votavas',
    '/parliament',
  ])('shows nothing on %s', (pathname) => {
    const { container } = renderAt(pathname);

    expect(container).toBeEmptyDOMElement();
  });
});
