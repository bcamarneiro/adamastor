import { describe, expect, it } from 'vitest';
import { bucketForStatusRaw, buildAttendanceBreakdown } from './breakdown';

describe('bucketForStatusRaw', () => {
  it.each([
    ['Presença (P)', 'present'],
    ['Presença Noutro Órgão (PNO)', 'present'],
    ['Ausência em Missão Parlamentar (AMP)', 'mission'],
    ['Falta Justificada (FJ)', 'justified'],
    ['Falta ao Quórum de Votação', 'quorum'],
    ['Falta', 'unjustified'],
    ['Outra coisa', null],
    [null, null],
  ])('%s -> %s', (raw, expected) => {
    expect(bucketForStatusRaw(raw)).toBe(expected);
  });
});

describe('buildAttendanceBreakdown', () => {
  it('counts by status_raw and keeps all buckets in order', () => {
    const rows = [
      'Presença (P)',
      'Presença (P)',
      'Presença Noutro Órgão (PNO)',
      'Ausência em Missão Parlamentar (AMP)',
      'Falta',
      'Falta',
      'Falta ao Quórum de Votação',
      'desconhecido',
    ].map((status_raw) => ({ status_raw }));
    const result = buildAttendanceBreakdown(rows);
    expect(result.map((b) => [b.key, b.count])).toEqual([
      ['present', 3],
      ['mission', 1],
      ['justified', 0],
      ['quorum', 1],
      ['unjustified', 2],
    ]);
  });
});
