/**
 * Pure helper functions for deputy transformation.
 * Extracted from transform.ts for easier unit testing.
 */

import type { ParliamentDeputado } from './types.js';

export const PARLIAMENT_PHOTO_URL = 'https://app.parlamento.pt/webutils/getimage.aspx';

const romanNumerals: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
  XI: 11,
  XII: 12,
  XIII: 13,
  XIV: 14,
  XV: 15,
  XVI: 16,
  XVII: 17,
  XVIII: 18,
  XIX: 19,
  XX: 20,
};

export function parseLegislature(legDes: string): number {
  return romanNumerals[legDes] || 17;
}

/**
 * Validate a Parliament biography/cadastro ID (`DepCadId` / `BID`).
 * Returns a positive integer or null when missing/invalid.
 */
export function parseBiographyId(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) {
      const parsed = Number.parseInt(trimmed, 10);
      return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
    }
  }
  return null;
}

/**
 * Build the direct Parliament portrait URL from a deputy's `biography_id` (`DepCadId` / `BID`).
 * Never accepts or falls back to `external_id` (`DepId`), which redirects to `/webutils/nophoto.jpg`.
 */
export function getPhotoUrl(biographyId: number | null | undefined): string | null {
  const validId = parseBiographyId(biographyId);
  if (validId === null) return null;
  return `${PARLIAMENT_PHOTO_URL}?id=${validId}&type=deputado`;
}

/**
 * Returns true when a URL points at parlamento.pt rather than our own stored mirror.
 */
export function isParlamentoPhotoUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length === 0) return false;
  try {
    const hostname = new URL(trimmed).hostname.toLowerCase();
    return hostname === 'parlamento.pt' || hostname.endsWith('.parlamento.pt');
  } catch {
    return trimmed.toLowerCase().includes('parlamento.pt');
  }
}

/**
 * Returns true when a URL is a non-empty stored photo URL (e.g. Supabase Storage),
 * as opposed to a remote parlamento.pt fallback URL.
 */
export function isStoredPhotoUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.length > 0 && !isParlamentoPhotoUrl(trimmed);
}

/**
 * Choose the `photo_url` to persist during deputy sync:
 * - Always preserve an existing stored (Supabase Storage) photo URL.
 * - Otherwise fall back to the direct `app.parlamento.pt` URL keyed by `biography_id`.
 * - If `biography_id` is missing, leave `null` (never use `external_id`).
 */
export function resolveDeputyPhotoUrl(
  existingPhotoUrl: string | null | undefined,
  biographyId: number | null | undefined
): string | null {
  if (isStoredPhotoUrl(existingPhotoUrl)) {
    return (existingPhotoUrl as string).trim();
  }
  return getPhotoUrl(biographyId);
}

/**
 * A deputy is active when their *current* situation is an "Efetivo" one.
 * The current situation is the open one (no end date, or ending today or later)
 * that started last. Having been "Efetivo" at some point is not enough: deputies
 * who were sworn in and then suspended (e.g. to join the Government) or resigned
 * would otherwise count, giving 271 "active" deputies for 230 seats.
 */
export function isActiveDeputy(dep: ParliamentDeputado, today: string = todayIso()): boolean {
  const open = dep.DepSituacao.filter((sit) => !sit.sioDtFim || sit.sioDtFim >= today);
  if (open.length === 0) return false;
  const current = open.reduce((a, b) => (b.sioDtInicio > a.sioDtInicio ? b : a));
  return current.sioDes.toLowerCase().includes('efetivo');
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getCurrentParty(dep: ParliamentDeputado): string | null {
  const now = new Date();
  const currentGP = dep.DepGP.find((gp) => {
    const endDate = gp.gpDtFim ? new Date(gp.gpDtFim) : null;
    return !endDate || endDate > now;
  });
  return currentGP?.gpSigla || dep.DepGP[0]?.gpSigla || null;
}

export function getMandateDates(dep: ParliamentDeputado): {
  start: string | null;
  end: string | null;
} {
  let start: string | null = null;
  let end: string | null = null;

  for (const sit of dep.DepSituacao) {
    if (!start || sit.sioDtInicio < start) {
      start = sit.sioDtInicio;
    }
    if (sit.sioDtFim) {
      if (!end || sit.sioDtFim > end) {
        end = sit.sioDtFim;
      }
    }
  }

  return { start, end };
}

/**
 * Deduplicates deputies by DepId, keeping the most recent record.
 */
export function deduplicateDeputies(
  deputados: ParliamentDeputado[]
): Map<number, ParliamentDeputado> {
  const uniqueDeputies = new Map<number, ParliamentDeputado>();

  for (const dep of deputados) {
    const existing = uniqueDeputies.get(dep.DepId);
    if (!existing) {
      uniqueDeputies.set(dep.DepId, dep);
    } else {
      const existingDates = getMandateDates(existing);
      const newDates = getMandateDates(dep);
      if (newDates.start && (!existingDates.start || newDates.start > existingDates.start)) {
        uniqueDeputies.set(dep.DepId, dep);
      }
    }
  }

  return uniqueDeputies;
}
