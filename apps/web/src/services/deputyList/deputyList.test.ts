import { describe, expect, it } from 'vitest';
import { createMockDeputyListItem } from '../../test/mocks/deputyList';
import { DEPUTY_SORT_OPTIONS, filterDeputies, filterOptions, sortDeputies } from './deputyList';

const ana = createMockDeputyListItem({
  id: 'a',
  short_name: 'Ana Exemplo',
  attendance_rate: 80,
  proposal_count: 5,
});
const alvaro = createMockDeputyListItem({
  id: 'b',
  short_name: 'Álvaro Modelo',
  party_id: 'party-b',
  party_acronym: 'PB',
  district_id: 'district-porto',
  district_name: 'Porto',
  attendance_rate: 95,
  proposal_count: 5,
});
const zulmira = createMockDeputyListItem({
  id: 'c',
  short_name: 'Zulmira Amostra',
  district_id: 'district-evora',
  district_name: 'Évora',
  attendance_rate: 0,
  meetings_total: 0,
  proposal_count: 30,
});
const bruna = createMockDeputyListItem({
  id: 'd',
  short_name: 'Bruna Teste',
  party_id: 'party-b',
  party_acronym: 'PB',
  attendance_rate: null,
  meetings_total: null,
  proposal_count: 0,
});

const all = [zulmira, bruna, ana, alvaro];
const names = (list: { short_name: string }[]) => list.map((d) => d.short_name);

describe('sortDeputies', () => {
  it('ordena por nome, com os acentos no sítio certo', () => {
    expect(names(sortDeputies(all, 'name'))).toEqual([
      'Álvaro Modelo',
      'Ana Exemplo',
      'Bruna Teste',
      'Zulmira Amostra',
    ]);
  });

  it('ordena por presenças e deixa para o fim quem não tem registos', () => {
    expect(names(sortDeputies(all, 'attendance'))).toEqual([
      'Álvaro Modelo',
      'Ana Exemplo',
      'Bruna Teste',
      'Zulmira Amostra',
    ]);
  });

  it('não trata «sem registos» como 0 % ao ordenar por presenças', () => {
    const zero = createMockDeputyListItem({
      id: 'e',
      short_name: 'Carla Zero',
      attendance_rate: 0,
      meetings_total: 40,
    });

    expect(names(sortDeputies([zulmira, zero], 'attendance'))).toEqual([
      'Carla Zero',
      'Zulmira Amostra',
    ]);
  });

  it('ordena por iniciativas e desempata por nome', () => {
    expect(names(sortDeputies(all, 'initiatives'))).toEqual([
      'Zulmira Amostra',
      'Álvaro Modelo',
      'Ana Exemplo',
      'Bruna Teste',
    ]);
  });

  it('não altera a lista recebida', () => {
    const input = [...all];
    sortDeputies(input, 'name');

    expect(input).toEqual(all);
  });
});

describe('filterDeputies', () => {
  it('devolve todos quando não há filtros', () => {
    expect(filterDeputies(all, {})).toHaveLength(4);
    expect(filterDeputies(all, { query: '', party: '', district: '' })).toHaveLength(4);
  });

  it('filtra por partido', () => {
    expect(names(filterDeputies(all, { party: 'pb' })).sort()).toEqual([
      'Bruna Teste',
      'Álvaro Modelo',
    ]);
  });

  it('filtra por distrito', () => {
    expect(names(filterDeputies(all, { district: 'evora' }))).toEqual(['Zulmira Amostra']);
  });

  it('procura no nome sem olhar a acentos nem a maiúsculas', () => {
    expect(names(filterDeputies(all, { query: 'alvaro' }))).toEqual(['Álvaro Modelo']);
    expect(filterDeputies(all, { query: 'ninguém' })).toEqual([]);
  });

  it('junta os dois filtros', () => {
    expect(names(filterDeputies(all, { party: 'pb', district: 'lisboa' }))).toEqual([
      'Bruna Teste',
    ]);
    expect(filterDeputies(all, { party: 'pa', district: 'porto' })).toEqual([]);
  });
});

describe('filterOptions', () => {
  it('lista os partidos e os distritos presentes, por ordem alfabética e sem repetições', () => {
    const options = filterOptions(all);

    expect(options.parties).toEqual([
      { value: 'pa', label: 'PA' },
      { value: 'pb', label: 'PB' },
    ]);
    expect(options.districts.map((d) => d.label)).toEqual(['Évora', 'Lisboa', 'Porto']);
  });

  it('ignora deputados sem partido ou sem distrito', () => {
    const loose = createMockDeputyListItem({
      party_id: null,
      party_acronym: null,
      district_id: null,
      district_name: null,
    });

    expect(filterOptions([loose])).toEqual({ parties: [], districts: [] });
  });
});

describe('DEPUTY_SORT_OPTIONS', () => {
  it('começa pela ordem alfabética e só oferece nome, presenças e iniciativas', () => {
    expect(DEPUTY_SORT_OPTIONS.map((option) => option.value)).toEqual([
      'name',
      'attendance',
      'initiatives',
    ]);
  });
});
