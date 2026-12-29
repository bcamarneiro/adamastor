/**
 * Snapshot guard
 *
 * Parliament sometimes serves a truncated initiatives file (344 of 2508 on
 * 2026-12-26 and 27). Proposal counts are recomputed from that file, so a short
 * list silently overwrites every deputy's numbers. Refuse it before writing.
 */

/** A list below this share of what we already store is treated as truncated. */
export const MIN_INITIATIVES_RATIO = 0.9;

export function assertInitiativesNotTruncated(fetched: number, stored: number): void {
  if (fetched < stored * MIN_INITIATIVES_RATIO) {
    throw new Error(
      `Initiatives list looks truncated: fetched ${fetched}, ${stored} already stored. Nothing was written. If the drop is real (e.g. new legislature), run with --force.`
    );
  }
}
