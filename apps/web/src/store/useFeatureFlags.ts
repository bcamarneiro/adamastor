import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Feature flags for toggling features that need work or are in development.
 * These can be toggled off to hide incomplete features from production.
 */
export interface FeatureFlags {
  /** Issue #37 - Download image functionality */
  downloadImage: boolean;
}

interface FeatureFlagsStore {
  flags: FeatureFlags;
  setFlag: (flag: keyof FeatureFlags, value: boolean) => void;
  setFlags: (flags: Partial<FeatureFlags>) => void;
}

// Default flags - set to false to hide broken features
const DEFAULT_FLAGS: FeatureFlags = {
  downloadImage: false, // Hide until download is fixed
};

export const useFeatureFlags = create<FeatureFlagsStore>()(
  persist(
    (set) => ({
      flags: DEFAULT_FLAGS,
      setFlag: (flag, value) =>
        set((state) => ({
          flags: { ...state.flags, [flag]: value },
        })),
      setFlags: (newFlags) =>
        set((state) => ({
          flags: { ...state.flags, ...newFlags },
        })),
    }),
    {
      name: 'debaixo-dolho-feature-flags',
    }
  )
);
