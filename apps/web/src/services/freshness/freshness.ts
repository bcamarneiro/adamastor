/** Data older than this many days is flagged as stale on every page. */
export const STALE_AFTER_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface Freshness {
  lastSyncedAt: Date;
  ageDays: number;
  isStale: boolean;
}

/**
 * Freshness of the data, from the most recent `sync_state.last_synced_at`.
 * Returns null when there is no valid timestamp (nothing to say).
 */
export function getFreshness(
  lastSyncedValues: Array<string | null | undefined>,
  now: Date = new Date()
): Freshness | null {
  const times = lastSyncedValues
    .map((v) => (v ? new Date(v).getTime() : Number.NaN))
    .filter((t) => Number.isFinite(t));

  if (times.length === 0) return null;

  const lastSyncedAt = new Date(Math.max(...times));
  const ageDays = Math.max(0, Math.floor((now.getTime() - lastSyncedAt.getTime()) / DAY_MS));

  return { lastSyncedAt, ageDays, isStale: ageDays > STALE_AFTER_DAYS };
}

/** "12 de julho de 2026" */
export function formatPortugueseDate(date: Date): string {
  return new Intl.DateTimeFormat('pt-PT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Lisbon',
  }).format(date);
}
