import { useCallback, useState } from 'react';

export const SAVED_DISTRICT_KEY = 'dolho:distrito';

export interface SavedDistrict {
  slug: string;
  name: string;
}

/**
 * What the reader said about their circle: nothing yet, a circle, or that they would
 * rather not say. It lives in this browser only and is never put in an address.
 */
export type CircleChoice =
  | { kind: 'unset' }
  | { kind: 'none' }
  | ({ kind: 'district' } & SavedDistrict);

const SKIPPED = '{"none":true}';

/** Holds the choice while the page is open when the browser refuses to store it. */
let sessionChoice: string | null = null;

function read(): string | null {
  try {
    return localStorage.getItem(SAVED_DISTRICT_KEY) ?? sessionChoice;
  } catch {
    return sessionChoice;
  }
}

/** True when the browser kept it; false when it only lasts while the page is open. */
function write(raw: string | null): boolean {
  try {
    if (raw === null) localStorage.removeItem(SAVED_DISTRICT_KEY);
    else localStorage.setItem(SAVED_DISTRICT_KEY, raw);
    sessionChoice = null;
    return true;
  } catch {
    // No storage (blocked, private window, quota).
    sessionChoice = raw;
    return false;
  }
}

export function getCircleChoice(): CircleChoice {
  try {
    const parsed: unknown = JSON.parse(read() ?? 'null');
    if (!parsed || typeof parsed !== 'object') return { kind: 'unset' };
    const { slug, name, none } = parsed as Partial<SavedDistrict> & { none?: unknown };
    if (typeof slug === 'string' && typeof name === 'string' && slug && name) {
      return { kind: 'district', slug, name };
    }
    return none === true ? { kind: 'none' } : { kind: 'unset' };
  } catch {
    return { kind: 'unset' };
  }
}

export function getSavedDistrict(): SavedDistrict | null {
  const choice = getCircleChoice();
  return choice.kind === 'district' ? { slug: choice.slug, name: choice.name } : null;
}

export function saveDistrict(district: SavedDistrict): boolean {
  return write(JSON.stringify({ slug: district.slug, name: district.name }));
}

/** The reader uses the site without saying where they vote. */
export function skipCircleChoice(): boolean {
  return write(SKIPPED);
}

export function clearSavedDistrict(): void {
  write(null);
}

/** The choice, and the three things a reader can do with it. */
export function useCircleChoice() {
  const [choice, setChoice] = useState<CircleChoice>(getCircleChoice);
  /** False once the browser refused to keep a choice. */
  const [isKept, setIsKept] = useState(true);

  const choose = useCallback((district: SavedDistrict) => {
    setIsKept(saveDistrict(district));
    setChoice({ kind: 'district', slug: district.slug, name: district.name });
  }, []);
  const skip = useCallback(() => {
    setIsKept(skipCircleChoice());
    setChoice({ kind: 'none' });
  }, []);
  const forget = useCallback(() => {
    clearSavedDistrict();
    setIsKept(true);
    setChoice({ kind: 'unset' });
  }, []);

  return { choice, isKept, choose, skip, forget };
}
