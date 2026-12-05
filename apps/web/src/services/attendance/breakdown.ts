export type AttendanceBucketKey = 'present' | 'mission' | 'justified' | 'quorum' | 'unjustified';

export interface AttendanceBucket {
  key: AttendanceBucketKey;
  label: string;
  note?: string;
  count: number;
}

const BUCKETS: { key: AttendanceBucketKey; label: string; note?: string }[] = [
  { key: 'present', label: 'Presente', note: 'inclui presença noutro órgão' },
  { key: 'mission', label: 'Em missão parlamentar' },
  { key: 'justified', label: 'Falta justificada' },
  { key: 'quorum', label: 'Falta ao quórum de votação' },
  { key: 'unjustified', label: 'Falta (sem justificação)' },
];

/** Maps the raw parlamento.pt status text to a bucket. Unknown values return null. */
export function bucketForStatusRaw(raw: string | null | undefined): AttendanceBucketKey | null {
  if (!raw) return null;
  const s = raw.trim();
  if (/\((P|PNO)\)/.test(s)) return 'present';
  if (/\(AMP\)/.test(s)) return 'mission';
  if (/\(FJ\)/.test(s)) return 'justified';
  if (/^Falta ao Qu[óo]rum/i.test(s)) return 'quorum';
  if (/^Falta$/i.test(s)) return 'unjustified';
  return null;
}

/** Counts rows by status_raw (not status: old AMP rows are misclassified there). */
export function buildAttendanceBreakdown(
  rows: { status_raw: string | null }[]
): AttendanceBucket[] {
  const counts = new Map<AttendanceBucketKey, number>();
  for (const row of rows) {
    const key = bucketForStatusRaw(row.status_raw);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return BUCKETS.map((b) => ({ ...b, count: counts.get(b.key) ?? 0 }));
}
