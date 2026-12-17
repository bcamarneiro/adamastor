export const SAVED_DISTRICT_KEY = 'dolho:distrito';

export interface SavedDistrict {
  slug: string;
  name: string;
}

export function getSavedDistrict(): SavedDistrict | null {
  try {
    const raw = localStorage.getItem(SAVED_DISTRICT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof (parsed as SavedDistrict).slug === 'string' &&
      typeof (parsed as SavedDistrict).name === 'string' &&
      (parsed as SavedDistrict).slug &&
      (parsed as SavedDistrict).name
    ) {
      const { slug, name } = parsed as SavedDistrict;
      return { slug, name };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDistrict(district: SavedDistrict): void {
  try {
    localStorage.setItem(
      SAVED_DISTRICT_KEY,
      JSON.stringify({ slug: district.slug, name: district.name })
    );
  } catch {
    // localStorage indisponível (modo privado, quota): ignorar.
  }
}

export function clearSavedDistrict(): void {
  try {
    localStorage.removeItem(SAVED_DISTRICT_KEY);
  } catch {
    // ignorar
  }
}
