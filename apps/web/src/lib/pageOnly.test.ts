import { describe, expect, it } from 'vitest';
import { pageOnly } from './pageOnly';

describe('pageOnly', () => {
  it('drops the search and the electoral circle', () => {
    expect(pageOnly('https://site.pt/semana/porto?q=aborto')).toBe(
      'https://site.pt/semana/:circulo'
    );
    expect(pageOnly('/distrito/viana-do-castelo#deputados')).toBe('/distrito/:circulo');
  });

  it('keeps every other page as it is', () => {
    for (const page of ['/', '/semana', '/distritos', '/distritos/comparar', '/temas/impostos']) {
      expect(pageOnly(page)).toBe(page);
    }
  });
});
