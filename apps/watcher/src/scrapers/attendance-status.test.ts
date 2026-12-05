import { describe, expect, test } from 'bun:test';
import { parseStatus } from './attendance-status';

describe('parseStatus', () => {
  test('classifies the labels the Parliament publishes', () => {
    expect(parseStatus('Presença (P)')).toBe('present');
    expect(parseStatus('Presença Noutro Órgão (PNO)')).toBe('present');
    expect(parseStatus('Falta ao Quórum de Votação')).toBe('absent_quorum');
    expect(parseStatus('Falta Justificada (FJ)')).toBe('absent_justified');
    expect(parseStatus('Ausência em Missão Parlamentar (AMP)')).toBe('absent_justified');
    expect(parseStatus('Falta')).toBe('absent_unjustified');
  });
});
