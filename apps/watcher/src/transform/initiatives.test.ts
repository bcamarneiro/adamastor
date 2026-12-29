import { describe, expect, it } from 'bun:test';
import {
  getInitiativeStatus,
  isUnanimousVote,
  parseInitiativeLegislature,
  parsePartyVoteDetail,
  toDbInitiative,
} from './initiatives-helpers.js';

describe('parsePartyVoteDetail', () => {
  it('parses real-shape detalhe with mixed casing, extra spaces and italic tags', () => {
    const detalhe =
      'A Favor: <I>PSD</I>, <I> CDS-PP</I><BR>Contra:<I>CH</I>, <I> BE</I><BR>Abstenção:<I>PS</I>';

    const result = parsePartyVoteDetail(detalhe);

    expect(result.favor).toEqual(['PSD', 'CDS-PP']);
    expect(result.against).toEqual(['CH', 'BE']);
    expect(result.abstain).toEqual(['PS']);
  });

  it('handles unaccented "Abstencao" header and an empty section', () => {
    // No "Contra" line at all → against stays empty.
    const detalhe = 'A Favor: <I>PS</I><BR>Abstencao:<I>IL</I>';

    const result = parsePartyVoteDetail(detalhe);

    expect(result.favor).toEqual(['PS']);
    expect(result.against).toEqual([]);
    expect(result.abstain).toEqual(['IL']);
  });
});

describe('getInitiativeStatus', () => {
  it('returns the Fase of the latest event by DataFase (ISO date)', () => {
    const status = getInitiativeStatus({
      IniEventos: [
        {
          EvtId: 'e1',
          OevId: 'o1',
          Fase: 'Apresentação',
          CodigoFase: '10',
          DataFase: '2024-01-01',
          Votacao: null,
        },
        {
          EvtId: 'e3',
          OevId: 'o3',
          Fase: 'Aprovação',
          CodigoFase: '40',
          DataFase: '2024-03-15',
          Votacao: null,
        },
        {
          EvtId: 'e2',
          OevId: 'o2',
          Fase: 'Discussão',
          CodigoFase: '20',
          DataFase: '2024-02-10',
          Votacao: null,
        },
      ],
    });
    expect(status).toBe('Aprovação');
  });

  it('returns undefined when there are no events', () => {
    expect(getInitiativeStatus({})).toBeUndefined();
    expect(getInitiativeStatus({ IniEventos: [] })).toBeUndefined();
  });
});

describe('parseInitiativeLegislature', () => {
  it('parses Roman numerals and numeric strings', () => {
    expect(parseInitiativeLegislature('XVI')).toBe(16);
    expect(parseInitiativeLegislature('XVII')).toBe(17);
    expect(parseInitiativeLegislature('xviii')).toBe(18);
    expect(parseInitiativeLegislature('17')).toBe(17);
  });

  it('falls back when IniLeg is missing or unrecognized', () => {
    expect(parseInitiativeLegislature(undefined, 17)).toBe(17);
    expect(parseInitiativeLegislature('', 18)).toBe(18);
    expect(parseInitiativeLegislature('invalid', 17)).toBe(17);
  });
});

describe('toDbInitiative', () => {
  it('always writes legislature explicitly on upsert payload using IniLeg', () => {
    const row = toDbInitiative(
      {
        IniId: '315638',
        IniDescTipo: 'Projeto de Lei',
        IniNr: '42',
        IniTitulo: 'Alteração ao Código do Trabalho',
        IniLeg: 'XVII',
        IniEventos: [
          {
            EvtId: 'e1',
            OevId: 'o1',
            Fase: 'Entrada',
            CodigoFase: '10',
            DataFase: '2025-06-05',
            Votacao: null,
          },
          {
            EvtId: 'e2',
            OevId: 'o2',
            Fase: 'Votação final global',
            CodigoFase: '90',
            DataFase: '2026-12-18',
            Votacao: null,
          },
        ],
      },
      16
    );

    expect(row).toEqual({
      external_id: '315638',
      type: 'Projeto de Lei',
      number: '42',
      title: 'Alteração ao Código do Trabalho',
      status: 'Votação final global',
      submitted_at: '2025-06-05',
      legislature: 17,
    });
  });

  it('falls back to defaultLegislature when IniLeg is absent so stale rows get corrected', () => {
    const row = toDbInitiative(
      {
        IniId: 315639,
        IniDescTipo: 'Proposta de Lei',
        IniTitulo: 'Orçamento de teste',
        IniEventos: [],
      },
      17
    );

    expect(row.legislature).toBe(17);
    expect(row.external_id).toBe('315639');
  });
});

describe('isUnanimousVote', () => {
  it('reads the value the source uses today', () => {
    expect(isUnanimousVote('unanime')).toBe(true);
    expect(isUnanimousVote(' Unânime ')).toBe(true);
  });

  it('still reads the older "Sim"', () => {
    expect(isUnanimousVote('Sim')).toBe(true);
  });

  it('is false when the field is empty or says anything else', () => {
    expect(isUnanimousVote(null)).toBe(false);
    expect(isUnanimousVote(undefined)).toBe(false);
    expect(isUnanimousVote('')).toBe(false);
    expect(isUnanimousVote('Não')).toBe(false);
  });
});
