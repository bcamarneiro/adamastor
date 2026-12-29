import type { DeputyListItem } from '@/lib/deputyIndicators';
import { slugify } from '@/lib/slug';
import { matchesQuery } from '@/lib/text';

export const MIN_SEARCH_LENGTH = 2;
export const MAX_DEPUTIES = 8;

export interface SearchHit {
  /** Where it leads. Unique, so it is also the key. */
  to: string;
  label: string;
  detail?: string;
}

export interface SearchGroup {
  title: string;
  hits: SearchHit[];
}

export interface SearchResult {
  groups: SearchGroup[];
  /** How many deputies match, including the ones that did not fit. */
  deputyCount: number;
}

function distinct(values: (string | null)[]): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))].sort((a, b) =>
    a.localeCompare(b, 'pt')
  );
}

/** Parties, constituencies and deputies whose name matches, plus the two long lists to look into. */
export function searchSite(deputies: DeputyListItem[], query: string): SearchResult {
  const term = query.trim();
  if (term.length < MIN_SEARCH_LENGTH) return { groups: [], deputyCount: 0 };

  const parties = distinct(deputies.map((d) => d.party_acronym)).filter((acronym) =>
    matchesQuery(acronym, term)
  );
  const districts = distinct(deputies.map((d) => d.district_name)).filter((name) =>
    matchesQuery(name, term)
  );
  const found = deputies.filter((d) => matchesQuery(`${d.short_name} ${d.name}`, term));
  const q = encodeURIComponent(term);

  const groups: SearchGroup[] = [
    {
      title: 'Partidos',
      hits: parties.map((acronym) => ({ to: `/partidos/${slugify(acronym)}`, label: acronym })),
    },
    {
      title: 'Círculos eleitorais',
      hits: districts.map((name) => ({ to: `/distrito/${slugify(name)}`, label: name })),
    },
    {
      title: 'Deputados',
      hits: found.slice(0, MAX_DEPUTIES).map((d) => ({
        to: `/deputado/${d.id}`,
        label: d.short_name,
        detail: [d.party_acronym, d.district_name].filter(Boolean).join(', '),
      })),
    },
    {
      title: 'Procurar nos títulos',
      hits: [
        { to: `/votacoes?q=${q}`, label: `«${term}» nas votações` },
        { to: `/initiatives?q=${q}`, label: `«${term}» nas iniciativas` },
      ],
    },
  ];

  if (found.length > MAX_DEPUTIES) {
    groups[2].hits.push({
      to: `/lista?q=${q}`,
      label: `Ver os ${found.length} deputados com «${term}»`,
    });
  }

  return { groups: groups.filter((group) => group.hits.length > 0), deputyCount: found.length };
}
