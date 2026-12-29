import { describe, expect, it } from 'vitest';
import { accentInsensitivePattern, fold, matchesQuery, postgrestQuote } from './text';

describe('fold', () => {
  it('drops accents and capitals', () => {
    expect(fold('  Évora ')).toBe('evora');
    expect(fold('João Conceição')).toBe('joao conceicao');
  });
});

describe('matchesQuery', () => {
  it('finds a name typed without accents', () => {
    expect(matchesQuery('António José Seguro', 'antonio')).toBe(true);
  });

  it('takes the words in any order', () => {
    expect(matchesQuery('Ana Maria Costa', 'costa ana')).toBe(true);
    expect(matchesQuery('Ana Maria Costa', 'costa rui')).toBe(false);
  });
});

describe('accentInsensitivePattern', () => {
  const finds = (query: string, text: string) =>
    new RegExp(accentInsensitivePattern(query), 'i').test(text);

  it('finds accented text from a plain query, and the other way round', () => {
    expect(finds('habitacao', 'Lei de Bases da Habitação')).toBe(true);
    expect(finds('saúde', 'Servico Nacional de Saude')).toBe(true);
  });

  it('takes what the reader types literally', () => {
    expect(finds('n.º 1/2024 (rev)', 'Lei n.º 1/2024 (rev)')).toBe(true);
    expect(finds('a.b', 'axb')).toBe(false);
    expect(() => new RegExp(accentInsensitivePattern('(['))).not.toThrow();
  });
});

describe('postgrestQuote', () => {
  it('wraps values in double quotes and escapes backslashes and quotes', () => {
    expect(postgrestQuote('joao, silva')).toBe('"joao, silva"');
    expect(postgrestQuote('a\\b "c"')).toBe('"a\\\\b \\"c\\""');
  });
});
