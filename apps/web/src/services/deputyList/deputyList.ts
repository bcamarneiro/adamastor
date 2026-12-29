import { byShortName, type DeputyListItem, hasAttendanceData } from '../../lib/deputyIndicators';

/** The orders a reader can choose. Alphabetical is the default; nothing is ranked for them. */
export type DeputySortKey = 'name' | 'attendance' | 'initiatives';

export const DEPUTY_SORT_OPTIONS: { value: DeputySortKey; label: string }[] = [
  { value: 'name', label: 'Nome (A–Z)' },
  { value: 'attendance', label: 'Presenças (da mais alta para a mais baixa)' },
  { value: 'initiatives', label: 'Iniciativas (do maior número para o menor)' },
];

export interface DeputyListFilters {
  partyId?: string | null;
  districtId?: string | null;
}

export function filterDeputies(
  deputies: DeputyListItem[],
  { partyId, districtId }: DeputyListFilters
): DeputyListItem[] {
  return deputies.filter(
    (d) => (!partyId || d.party_id === partyId) && (!districtId || d.district_id === districtId)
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
  id: string;
  label: string;
}

/** The parties and districts that have deputies in the list, alphabetical, for the filters. */
export function filterOptions(deputies: DeputyListItem[]): {
  parties: FilterOption[];
  districts: FilterOption[];
} {
  const parties = new Map<string, string>();
  const districts = new Map<string, string>();

  for (const d of deputies) {
    if (d.party_id && d.party_acronym) parties.set(d.party_id, d.party_acronym);
    if (d.district_id && d.district_name) districts.set(d.district_id, d.district_name);
  }

  const toOptions = (map: Map<string, string>) =>
    [...map]
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt'));

  return { parties: toOptions(parties), districts: toOptions(districts) };
}
