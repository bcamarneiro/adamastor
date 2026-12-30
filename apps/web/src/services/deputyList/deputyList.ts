import { byShortName, type DeputyListItem, hasAttendanceData } from '../../lib/deputyIndicators';
import { slugify } from '../../lib/slug';
import { matchesQuery } from '../../lib/text';

/** The orders a reader can choose. Alphabetical is the default; nothing is ranked for them. */
export type DeputySortKey = 'name' | 'attendance' | 'initiatives';

export const DEPUTY_SORT_OPTIONS: { value: DeputySortKey; label: string }[] = [
  { value: 'name', label: 'Nome (A–Z)' },
  { value: 'attendance', label: 'Presenças (da mais alta para a mais baixa)' },
  { value: 'initiatives', label: 'Iniciativas (do maior número para o menor)' },
];

/** Parties and districts go by the same slugs as their pages, so the filters fit in an address. */
export interface DeputyListFilters {
  query?: string;
  party?: string;
  district?: string;
}

const slugOf = (name: string | null) => (name ? slugify(name) : '');

export function filterDeputies(
  deputies: DeputyListItem[],
  { query = '', party, district }: DeputyListFilters
): DeputyListItem[] {
  return deputies.filter(
    (d) =>
      (!party || slugOf(d.party_acronym) === party) &&
      (!district || slugOf(d.district_name) === district) &&
      matchesQuery(`${d.short_name} ${d.name}`, query)
  );
}

/** Attendance to sort by, or null when the deputy has no attendance records. */
function attendanceOf(deputy: DeputyListItem): number | null {
  return hasAttendanceData(deputy) ? deputy.attendance_rate : null;
}

/**
 * Returns a sorted copy. Ties, and deputies without attendance records, fall back to
 * alphabetical order; those without records always come after those with them.
 */
export function sortDeputies(deputies: DeputyListItem[], key: DeputySortKey): DeputyListItem[] {
  const sorted = [...deputies];

  if (key === 'attendance') {
    return sorted.sort((a, b) => {
      const rateA = attendanceOf(a);
      const rateB = attendanceOf(b);
      if (rateA === null || rateB === null) {
        if (rateA === rateB) return byShortName(a, b);
        return rateA === null ? 1 : -1;
      }
      return rateB - rateA || byShortName(a, b);
    });
  }

  if (key === 'initiatives') {
    return sorted.sort((a, b) => b.proposal_count - a.proposal_count || byShortName(a, b));
  }

  return sorted.sort(byShortName);
}

interface FilterOption {
  /** The slug, as in the address. */
  value: string;
  label: string;
}

function distinctOptions(names: (string | null)[]): FilterOption[] {
  return [...new Set(names)]
    .filter((name) => name !== null)
    .sort((a, b) => a.localeCompare(b, 'pt'))
    .map((name) => ({ value: slugify(name), label: name }));
}

/** The parties and districts that have deputies in the list, alphabetical, for the filters. */
export function filterOptions(deputies: DeputyListItem[]): {
  parties: FilterOption[];
  districts: FilterOption[];
} {
  return {
    parties: distinctOptions(deputies.map((d) => d.party_acronym)),
    districts: distinctOptions(deputies.map((d) => d.district_name)),
  };
}
