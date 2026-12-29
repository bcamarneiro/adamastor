import { describe, expect, it } from 'vitest';
import {
  formatList,
  hasPartyRecord,
  officialUrl,
  partyFilterExpr,
  positionOf,
  resultLabel,
  votePath,
} from './votes';

const vote = {
  parties_favor: ['PSD', 'CDS-PP'],
  parties_against: ['PS'],
  parties_abstain: ['IL'],
};

describe('positionOf', () => {
  it('classifica cada posição', () => {
    expect(positionOf(vote, 'PSD')).toBe('favor');
    expect(positionOf(vote, 'PS')).toBe('contra');
    expect(positionOf(vote, 'IL')).toBe('abstenção');
    expect(positionOf(vote, 'BE')).toBe('sem registo');
  });
  it('aguenta listas nulas', () => {
    expect(
      positionOf({ parties_favor: null, parties_against: null, parties_abstain: null }, 'PS')
    ).toBe('sem registo');
  });
});

describe('hasPartyRecord', () => {
  it('distingue uma votação sem partidos registados', () => {
    expect(hasPartyRecord(vote)).toBe(true);
    expect(hasPartyRecord({ parties_favor: [], parties_against: null, parties_abstain: [] })).toBe(
      false
    );
  });
});

describe('helpers', () => {
  it('resultLabel', () => {
    expect(resultLabel({ result: 'approved', is_unanimous: false })).toBe('Aprovado');
    expect(resultLabel({ result: 'rejected', is_unanimous: false })).toBe('Rejeitado');
    expect(resultLabel({ result: 'approved', is_unanimous: true })).toBe(
      'Aprovado por unanimidade'
    );
  });
  it('officialUrl', () => {
    expect(officialUrl('123')).toContain('BID=123');
  });
  it('votePath', () => {
    expect(votePath('12345')).toBe('/votacoes/12345');
    expect(votePath('vote/a b')).toBe('/votacoes/vote%2Fa%20b');
  });
  it('formatList', () => {
    expect(formatList(['A', 'B'])).toBe('A, B');
    expect(formatList([])).toBe('—');
    expect(formatList(null)).toBe('—');
  });
  it('partyFilterExpr cobre as três colunas', () => {
    const e = partyFilterExpr('CDS-PP');
    expect(e).toContain('parties_favor.cs.{"CDS-PP"}');
    expect(e).toContain('parties_against.cs.{"CDS-PP"}');
    expect(e).toContain('parties_abstain.cs.{"CDS-PP"}');
  });
});
