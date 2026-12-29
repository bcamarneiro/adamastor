import type { DeputyDetail } from './supabase';

/** What a card needs to show a deputy: who they are and the two indicators. */
export type DeputyListItem = Pick<
  DeputyDetail,
  | 'id'
  | 'name'
  | 'short_name'
  | 'photo_url'
  | 'party_id'
  | 'party_acronym'
  | 'party_color'
  | 'district_id'
  | 'district_name'
  | 'proposal_count'
  | 'attendance_rate'
  | 'meetings_total'
>;

/** The columns of `deputy_details` behind {@link DeputyListItem}. */
export const DEPUTY_LIST_COLUMNS =
  'id, name, short_name, photo_url, party_id, party_acronym, party_color, district_id, district_name, proposal_count, attendance_rate, meetings_total';

/** A deputy with no attendance records gets «sem dados», never 0 %. */
export function hasAttendanceData(deputy: { meetings_total: number | null }): boolean {
  return (deputy.meetings_total ?? 0) > 0;
}

/** «92 %», or null when there are no attendance records to compute it from. */
export function formatAttendanceRate(deputy: {
  attendance_rate: number | null;
  meetings_total: number | null;
}): string | null {
  if (!hasAttendanceData(deputy) || deputy.attendance_rate === null) return null;
  return `${Math.round(deputy.attendance_rate)} %`;
}

/**
 * Average attendance of a group of deputies, leaving out those with no records: the
 * database stores them as 0 %, which would count them as always absent.
 */
export function averageAttendance(
  deputies: { attendance_rate: number | null; meetings_total: number | null }[]
): number | null {
  const rates = deputies
    .filter(hasAttendanceData)
    .map((d) => d.attendance_rate)
    .filter((rate) => rate !== null);
  if (rates.length === 0) return null;
  return rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
}

export function initiativesLabel(count: number): string {
  return count === 1 ? 'iniciativa' : 'iniciativas';
}

/**
 * Party and constituency totals add up the initiatives of each deputy, so one
 * signed by ten deputies counts ten times. They are signatures, not initiatives.
 */
export function signaturesLabel(count: number): string {
  return count === 1 ? 'assinatura' : 'assinaturas';
}

export const SIGNATURES_NOTE =
  'Assinaturas: a soma das iniciativas de cada deputado. Uma iniciativa assinada por dez deputados conta dez vezes.';

/** Alphabetical by the name shown on the cards, with Portuguese accents in their place. */
export function byShortName(a: { short_name: string }, b: { short_name: string }): number {
  return a.short_name.localeCompare(b.short_name, 'pt');
}
