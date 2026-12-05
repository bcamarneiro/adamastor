/**
 * Pure helper functions for deputy transformation.
 * Extracted from transform.ts for easier unit testing.
 */

import type { ParliamentDeputado } from './types.js';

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

export function getPhotoUrl(depId: number): string {
  return `https://app.parlamento.pt/webutils/getimage.aspx?id=${depId}&type=deputado`;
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
