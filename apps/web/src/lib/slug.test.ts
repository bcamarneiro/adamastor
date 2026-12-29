import { describe, expect, it } from 'vitest';
import { slugify } from './slug';

describe('slugify', () => {
  it('tira acentos e cedilhas', () => {
    expect(slugify('Bragança')).toBe('braganca');
    expect(slugify('Santarém')).toBe('santarem');
    expect(slugify('Açores')).toBe('acores');
  });

  it('troca espaços por hífenes', () => {
    expect(slugify('Viana do Castelo')).toBe('viana-do-castelo');
    expect(slugify('Fora da Europa')).toBe('fora-da-europa');
  });
});
