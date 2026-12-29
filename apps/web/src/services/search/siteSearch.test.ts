import { describe, expect, it } from 'vitest';
import type { DeputyListItem } from '@/lib/deputyIndicators';
import { MAX_DEPUTIES, searchSite } from './siteSearch';

const deputy = (id: string, short_name: string, party: string, district: string) =>
  ({
    id,
    short_name,
    name: `${short_name} da Conceição`,
    party_acronym: party,
    district_name: district,
  }) as DeputyListItem;

const deputies = [
  deputy('1', 'João Porto', 'PSD', 'Évora'),
  deputy('2', 'Ana Costa', 'PS', 'Porto'),
];

const titles = (query: string) => searchSite(deputies, query).groups.map((g) => g.title);

describe('searchSite', () => {
  it('waits for two characters', () => {
    expect(searchSite(deputies, 'a').groups).toEqual([]);
  });

  it('finds people, constituencies and parties without accents', () => {
    expect(searchSite(deputies, 'joao').groups[0].hits[0]).toMatchObject({
      to: '/deputado/1',
      detail: 'PSD, Évora',
    });
    expect(searchSite(deputies, 'evora').groups[0].hits[0].to).toBe('/distrito/evora');
    expect(searchSite(deputies, 'psd').groups[0].hits[0].to).toBe('/partidos/psd');
    expect(titles('porto')).toEqual(['Círculos eleitorais', 'Deputados', 'Procurar nos títulos']);
  });

  it('finds the full name too', () => {
    expect(searchSite(deputies, 'conceicao').deputyCount).toBe(2);
  });

  it('always offers the votes and the initiatives, with the query escaped', () => {
    const [group] = searchSite(deputies, 'água & luz').groups;
    expect(group.hits.map((h) => h.to)).toEqual([
      '/votacoes?q=%C3%A1gua%20%26%20luz',
      '/initiatives?q=%C3%A1gua%20%26%20luz',
    ]);
  });

  it('says how many there are when they do not all fit', () => {
    const many = Array.from({ length: 12 }, (_, i) => deputy(`${i}`, `Rui ${i}`, 'PS', 'Braga'));
    const group = searchSite(many, 'rui').groups[0];
    expect(group.hits).toHaveLength(MAX_DEPUTIES + 1);
    expect(group.hits[MAX_DEPUTIES]).toMatchObject({
      to: '/lista?q=rui',
      label: 'Ver os 12 deputados com «rui»',
    });
  });
});
