import { useEffect } from 'react';
import { create } from 'zustand';

export const VISIT_KEY = 'dolho:visita';

/** Away for longer than this, coming back is a new visit. A reload is not. */
const NEW_VISIT_AFTER_MS = 30 * 60 * 1000;

interface SavedVisit {
  /** When the previous visit started. Null on the very first one. */
  since: string | null;
  /** When this visit started. */
  startedAt: string;
  /** The last time this browser was seen here. */
  seenAt: string;
}

const isDate = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));

function read(): SavedVisit | null {
  try {
    const saved = JSON.parse(localStorage.getItem(VISIT_KEY) ?? 'null') as SavedVisit | null;
    if (!saved || !isDate(saved.seenAt)) return null;
    return {
      since: isDate(saved.since) ? saved.since : null,
      startedAt: isDate(saved.startedAt) ? saved.startedAt : saved.seenAt,
      seenAt: saved.seenAt,
    };
  } catch {
    return null;
  }
}

function write(visit: SavedVisit) {
  try {
    localStorage.setItem(VISIT_KEY, JSON.stringify(visit));
  } catch {
    // No storage (private window, quota): every visit is the first one.
  }
}

/** To the minute: the date goes in a request, and a precise one would single out a browser. */
function toMinute(date: Date): string {
  return new Date(Math.floor(date.getTime() / 60_000) * 60_000).toISOString();
}

/**
 * The page opened, or its tab was picked up again. Returns when the previous visit started:
 * votes can reach the site while someone reads, and counting from the end would skip them.
 */
export function arrive(now = new Date()): string | null {
  const saved = read();
  const isNewVisit = saved && now.getTime() - Date.parse(saved.seenAt) > NEW_VISIT_AFTER_MS;
  const since = (isNewVisit ? saved.startedAt : saved?.since) ?? null;
  const seenAt = toMinute(now);
  write({ since, startedAt: saved && !isNewVisit ? saved.startedAt : seenAt, seenAt });
  return since;
}

/** The tab was put away: the visit lasted until now, however long the reading took. */
export function leave(now = new Date()) {
  const saved = read();
  if (saved) write({ ...saved, seenAt: toMinute(now) });
}

export const useVisitStore = create<{ since: string | null }>(() => ({ since: arrive() }));

/** Keeps the date of the visit up to date while the site is open. */
export function useTrackVisit() {
  useEffect(() => {
    const onChange = () => {
      if (document.visibilityState === 'hidden') leave();
      else useVisitStore.setState({ since: arrive() });
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
}
