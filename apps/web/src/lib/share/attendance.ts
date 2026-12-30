import { NO_DATA } from './previews.js';

/** «42 em 45 reuniões plenárias (93,3 %)», or «sem dados» when the records have no count. */
export function formatPlenaryAttendance(facts: {
  attendance_rate?: number | null;
  meetings_attended?: number | null;
  meetings_total?: number | null;
}): string {
  if (
    typeof facts.meetings_total === 'number' &&
    facts.meetings_total > 0 &&
    typeof facts.meetings_attended === 'number'
  ) {
    const base = `${facts.meetings_attended} em ${facts.meetings_total} reuniões plenárias`;
    if (typeof facts.attendance_rate === 'number') {
      return `${base} (${facts.attendance_rate.toFixed(1).replace('.', ',')} %)`;
    }
    return base;
  }
  return NO_DATA;
}
