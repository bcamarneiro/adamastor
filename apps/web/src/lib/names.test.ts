import { describe, expect, it } from 'vitest';
import { readableName } from './names';

describe('readableName', () => {
  it.each([
    ['JOÃO DA SILVA', 'João da Silva'],
    ['ÁLVARO VALE E AZEVEDO', 'Álvaro Vale e Azevedo'],
    ['FORA DA EUROPA', 'Fora da Europa'],
    ['MARIA SÁ-CARNEIRO', 'Maria Sá-Carneiro'],
    ['Já Escrito Assim', 'Já Escrito Assim'],
  ])('%s', (raw, expected) => {
    expect(readableName(raw)).toBe(expected);
  });
});
