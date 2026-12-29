import { useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'system' | 'light' | 'dark';

interface AppSettings {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

export const useAppSettingsStore = create<AppSettings>()(
  persist(
    (set) => ({
      theme: 'system',
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'sidebar-storage',
      version: 1,
      // Before version 1 nobody could choose: a saved «light» was the default, not a choice.
      migrate: () => ({ theme: 'system' as const }),
    }
  )
);

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Puts the chosen theme on the document, and follows the device while the choice is «system». */
export function useApplyTheme() {
  const theme = useAppSettingsStore((state) => state.theme);

  useEffect(() => {
    const device = window.matchMedia?.(DARK_QUERY);
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && Boolean(device?.matches));
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    device?.addEventListener('change', apply);
    return () => device?.removeEventListener('change', apply);
  }, [theme]);
}
