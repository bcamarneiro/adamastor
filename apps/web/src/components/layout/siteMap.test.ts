import { describe, expect, it } from 'vitest';
import { findSection, PROJECT_PAGES, pageLabel, pagesUnder, SECTIONS, tabsOf } from './siteMap';

const section = (id: string) => {
  const found = SECTIONS.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`No section ${id}`);
  return found;
};

describe('siteMap', () => {
  it('has the five sections of the menu, in its order', () => {
    expect(SECTIONS.map((item) => item.label)).toEqual([
      'O teu círculo',
      'Propostas',
      'Deputados',
      'Temas',
      'Agenda',
    ]);
  });

  it('lists every address once', () => {
    const paths = [
      ...SECTIONS.flatMap((item) =>
        item.pages.flatMap((page) => [page.path, ...(page.also ?? [])])
      ),
      ...PROJECT_PAGES.map((page) => page.path),
    ];
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('sends each menu entry to a page of its own section', () => {
    for (const item of SECTIONS) {
      expect(item.pages.map((page) => page.path)).toContain(item.path);
    }
  });

  it.each([
    ['/report-card', 'circulo'],
    ['/semana', 'circulo'],
    ['/semana/porto', 'circulo'],
    ['/distritos', 'circulo'],
    ['/distritos/comparar', 'circulo'],
    ['/distrito/porto', 'circulo'],
    ['/initiatives', 'propostas'],
    ['/initiatives/315002/details', 'propostas'],
    ['/votacoes', 'propostas'],
    ['/votacoes/123', 'propostas'],
    ['/como-votavas', 'propostas'],
    ['/diplomas', 'propostas'],
    ['/diplomas/45', 'propostas'],
    ['/peticoes', 'propostas'],
    ['/peticoes/7', 'propostas'],
    ['/lista', 'deputados'],
    ['/deputado/abc', 'deputados'],
    ['/partidos', 'deputados'],
    ['/partidos/pa', 'deputados'],
    ['/partidos/comparar', 'deputados'],
    ['/perguntas', 'deputados'],
    ['/parliament', 'deputados'],
    ['/temas', 'temas'],
    ['/temas/habitacao', 'temas'],
    ['/agenda', 'agenda'],
  ])('puts %s in the section «%s»', (pathname, id) => {
    expect(findSection(pathname)?.id).toBe(id);
  });

  it.each([
    '/',
    '/about',
    '/metodologia',
    '/dados',
    '/listagem',
    '/temasx',
  ])('puts %s in no section', (pathname) => {
    expect(findSection(pathname)).toBeUndefined();
  });

  it('gives each section the tabs of the design, and none to a section of one page', () => {
    const labels = (id: string) => tabsOf(section(id)).map((page) => page.label);
    expect(labels('circulo')).toEqual(['O teu círculo', 'A tua semana', 'Todos os círculos']);
    expect(labels('propostas')).toEqual(['Iniciativas', 'Votações', 'Leis e diplomas', 'Petições']);
    expect(labels('deputados')).toEqual(['Lista', 'Partidos', 'Perguntas ao Governo']);
    expect(labels('temas')).toEqual([]);
    expect(labels('agenda')).toEqual([]);
  });

  it('does not repeat the name of a section under it', () => {
    expect(pagesUnder(section('circulo')).map((page) => page.label)).toEqual([
      'A tua semana',
      'Todos os círculos',
    ]);
    expect(pagesUnder(section('temas'))).toEqual([]);
    expect(pagesUnder(section('propostas')).map((page) => page.path)).toContain('/como-votavas');
  });

  it('names a page by its address and refuses an address it does not know', () => {
    expect(pageLabel('/diplomas')).toBe('Leis e diplomas');
    expect(() => pageLabel('/nada')).toThrow();
  });
});
